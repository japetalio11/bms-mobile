import {
  View,
  ScrollView,
  Pressable,
  RefreshControl,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { useState, useCallback, useMemo, useEffect } from "react";
import type { JSX } from "react";
import { Text, Card, useToast } from "heroui-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { useUniwind } from "uniwind";
import { AppIcon as Ionicons } from "../../components/AppIcon";
import { Header } from "../../components/Header";
import { BottomSheetHeader } from "../../components/BottomSheetHeader";
import { MobileEmptyState } from "../../components/MobileEmptyState";
import { useAuth } from "../../context/UserContext";
import { useNetwork } from "../../context/NetworkContext";
import {
  getMySelfMonitoringLogsApi,
  createSelfMonitoringLogApi,
  deleteSelfMonitoringLogApi,
} from "../../config/api";
import type { SelfMonitoringLogRecord, CreateSelfMonitoringPayload } from "../../config/api";
import {
  getSelfMonitoringLogsLocal,
  saveSelfMonitoringLogsLocal,
  createSelfMonitoringLogLocal,
  deleteSelfMonitoringLogLocal,
} from "../../db/repository";
import { subscribeSyncEvents } from "../../services/syncEngine";
import { triggerLightHaptic, triggerSelectionHaptic } from "../../lib/haptics";

const SYMPTOM_OPTIONS = [
  "Headache",
  "Blurred Vision",
  "Swelling",
  "Dizziness",
  "Nausea",
  "Shortness of Breath",
] as const;

type PeriodType = "morning" | "evening";

function getLocalDateKey(dateInput?: string | Date): string {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateHeading(dateKey: string): string {
  const todayKey = getLocalDateKey(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);

  const [y, m, d] = dateKey.split("-").map(Number);
  const parsed = y && m && d ? new Date(y, m - 1, d) : new Date(dateKey);
  const formatted = Number.isNaN(parsed.getTime())
    ? dateKey
    : parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  if (dateKey === todayKey) return `Today · ${formatted}`;
  if (dateKey === yesterdayKey) return `Yesterday · ${formatted}`;
  return formatted;
}

function getBpCategory(systolic?: number | null, diastolic?: number | null) {
  if (!systolic || !diastolic) return null;
  if (systolic >= 140 || diastolic >= 90) {
    return {
      label: "High BP",
      isAlert: true,
      bg: "#451a1d",
      lightBg: "#fee2e2",
      text: "#dc2626",
      darkText: "#fca5a5",
    };
  }
  if (systolic >= 130 || diastolic >= 80) {
    return {
      label: "Elevated",
      isAlert: false,
      bg: "#422c0c",
      lightBg: "#fef3c7",
      text: "#b45309",
      darkText: "#fcd34d",
    };
  }
  if (systolic < 90 || diastolic < 60) {
    return {
      label: "Low BP",
      isAlert: false,
      bg: "#172554",
      lightBg: "#dbeafe",
      text: "#1d4ed8",
      darkText: "#93c5fd",
    };
  }
  return {
    label: "Normal",
    isAlert: false,
    bg: "#052e16",
    lightBg: "#dcfce7",
    text: "#15803d",
    darkText: "#86efac",
  };
}

function defaultPeriodForNow(): PeriodType {
  return new Date().getHours() < 12 ? "morning" : "evening";
}

export default function MonitoringScreen(): JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { toast } = useToast();
  const { theme } = useUniwind();
  const isDark = theme === "dark";
  const { user, token, motherRecord } = useAuth();
  const { isOnline } = useNetwork();

  const [logs, setLogs] = useState<SelfMonitoringLogRecord[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [periodFilter, setPeriodFilter] = useState<"all" | PeriodType>("all");

  const [sheetOpen, setSheetOpen] = useState(false);
  const [period, setPeriod] = useState<PeriodType>(defaultPeriodForNow);
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [pulse, setPulse] = useState("");
  const [weight, setWeight] = useState("");
  const [temperature, setTemperature] = useState("");
  const [kicks, setKicks] = useState("");
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [logToDelete, setLogToDelete] = useState<SelfMonitoringLogRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const motherId = motherRecord?.mother_id || "";
  const activePregnancyId =
    motherRecord?.pregnancies?.find((p) => p.pregnancy_status?.toLowerCase() === "active")?.pregnancy_id ?? null;

  const loadLogs = useCallback(async () => {
    try {
      const localItems = await getSelfMonitoringLogsLocal(motherId || undefined);
      setLogs(localItems);
    } catch (error) {
      console.warn("Could not read saved monitoring logs:", error);
    }

    if (isOnline && token) {
      try {
        const fresh = await getMySelfMonitoringLogsApi(token);
        const currentLocal = await getSelfMonitoringLogsLocal(motherId || undefined);
        const pendingLocal = currentLocal.filter((item) => item.sync_status === "pending");
        const freshIds = new Set(fresh.map((item) => item.log_id));
        const merged = [
          ...pendingLocal.filter((item) => !freshIds.has(item.log_id)),
          ...fresh,
        ].sort((a, b) => (b.recorded_date || "").localeCompare(a.recorded_date || ""));
        setLogs(merged);
        if (fresh.length > 0) {
          await saveSelfMonitoringLogsLocal(fresh, motherId || undefined);
        }
      } catch (error) {
        console.warn("Could not refresh self-monitoring logs:", error);
      }
    }
  }, [motherId, isOnline, token]);

  useEffect(() => {
    const unsubscribe = subscribeSyncEvents((event) => {
      if (
        event.type === "sync_completed" ||
        event.actionType === "CREATE_SELF_MONITORING" ||
        event.actionType === "DELETE_SELF_MONITORING"
      ) {
        void loadLogs();
      }
    });
    return () => unsubscribe();
  }, [loadLogs]);

  useFocusEffect(
    useCallback(() => {
      void loadLogs();
    }, [loadLogs])
  );

  const onRefresh = async () => {
    triggerLightHaptic();
    setIsRefreshing(true);
    try {
      await loadLogs();
    } finally {
      setIsRefreshing(false);
    }
  };

  const todayKey = useMemo(() => getLocalDateKey(new Date()), []);

  const todaySummary = useMemo(() => {
    const todayLogs = logs.filter((item) => getLocalDateKey(item.recorded_date) === todayKey);
    const morning = todayLogs.find((item) => item.period === "morning") || null;
    const evening = todayLogs.find((item) => item.period === "evening") || null;
    return { morning, evening };
  }, [logs, todayKey]);

  const groupedLogs = useMemo(() => {
    const filtered = periodFilter === "all" ? logs : logs.filter((item) => item.period === periodFilter);
    const map = new Map<string, SelfMonitoringLogRecord[]>();
    for (const item of filtered) {
      const key = getLocalDateKey(item.recorded_date) || "Unknown";
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [logs, periodFilter]);

  const openLogSheet = (initialPeriod?: PeriodType) => {
    triggerLightHaptic();
    setPeriod(initialPeriod ?? defaultPeriodForNow());
    setSystolic("");
    setDiastolic("");
    setPulse("");
    setWeight("");
    setTemperature("");
    setKicks("");
    setSelectedSymptoms([]);
    setNotes("");
    setFormError(null);
    setSheetOpen(true);
  };

  const toggleSymptom = (symptom: string) => {
    triggerSelectionHaptic();
    setSelectedSymptoms((prev) =>
      prev.includes(symptom) ? prev.filter((item) => item !== symptom) : [...prev, symptom]
    );
  };

  const liveBpStatus = useMemo(() => {
    const sys = Number(systolic);
    const dia = Number(diastolic);
    if (!Number.isFinite(sys) || !Number.isFinite(dia) || sys < 50 || dia < 30) return null;
    return getBpCategory(sys, dia);
  }, [systolic, diastolic]);

  const handleSave = async () => {
    setFormError(null);
    const sysNum = Number(systolic.trim());
    const diaNum = Number(diastolic.trim());

    if (!Number.isInteger(sysNum) || sysNum < 60 || sysNum > 260) {
      setFormError("Enter a valid systolic BP between 60 and 260 mmHg.");
      return;
    }
    if (!Number.isInteger(diaNum) || diaNum < 40 || diaNum > 180) {
      setFormError("Enter a valid diastolic BP between 40 and 180 mmHg.");
      return;
    }

    const pulseNum = pulse.trim() ? Number(pulse.trim()) : null;
    if (pulseNum !== null && (!Number.isFinite(pulseNum) || pulseNum < 30 || pulseNum > 220)) {
      setFormError("Pulse rate should be between 30 and 220 bpm.");
      return;
    }

    const weightNum = weight.trim() ? Number(weight.trim()) : null;
    if (weightNum !== null && (!Number.isFinite(weightNum) || weightNum < 25 || weightNum > 250)) {
      setFormError("Weight should be between 25 and 250 kg.");
      return;
    }

    const tempNum = temperature.trim() ? Number(temperature.trim()) : null;
    if (tempNum !== null && (!Number.isFinite(tempNum) || tempNum < 34 || tempNum > 43)) {
      setFormError("Temperature should be between 34.0 and 43.0 °C.");
      return;
    }

    const kicksNum = kicks.trim() ? Number(kicks.trim()) : null;
    if (kicksNum !== null && (!Number.isInteger(kicksNum) || kicksNum < 0 || kicksNum > 200)) {
      setFormError("Baby kicks should be a whole number between 0 and 200.");
      return;
    }

    const payload: CreateSelfMonitoringPayload = {
      recorded_date: new Date().toISOString(),
      period,
      bp_systolic: sysNum,
      bp_diastolic: diaNum,
      pulse_rate_bpm: pulseNum !== null ? Math.round(pulseNum) : null,
      weight_kg: weightNum,
      temperature_celsius: tempNum,
      fetal_movement_count: kicksNum,
      symptoms: selectedSymptoms.length > 0 ? selectedSymptoms.join(", ") : null,
      notes: notes.trim() || null,
    };

    setIsSubmitting(true);
    try {
      let savedOffline = false;
      if (isOnline && token) {
        try {
          const created = await createSelfMonitoringLogApi(payload, token);
          await saveSelfMonitoringLogsLocal([created], motherId || undefined);
        } catch {
          await createSelfMonitoringLogLocal(payload, motherId, user?.user_id, activePregnancyId);
          savedOffline = true;
        }
      } else {
        await createSelfMonitoringLogLocal(payload, motherId, user?.user_id, activePregnancyId);
        savedOffline = true;
      }

      await loadLogs();
      setSheetOpen(false);
      triggerLightHaptic();
      toast.show({
        label: savedOffline ? "Saved offline" : "Daily vitals recorded",
        description: savedOffline
          ? "Will sync automatically when you reconnect."
          : `${period === "morning" ? "Morning" : "Evening"} BP ${sysNum}/${diaNum} mmHg saved.`,
        variant: "success",
      });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Could not save reading. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!logToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      const isLocalOnly = logToDelete.log_id.startsWith("self_vital_local_");
      if (isOnline && token && !isLocalOnly) {
        await deleteSelfMonitoringLogApi(logToDelete.log_id, token);
      }
      await deleteSelfMonitoringLogLocal(logToDelete.log_id, isOnline, user?.user_id);
      setLogToDelete(null);
      await loadLogs();
      triggerLightHaptic();
      toast.show({ label: "Reading removed", variant: "success" });
    } catch (error) {
      toast.show({
        label: "Could not delete reading",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "danger",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#003f2c" />}
      >
        <Card className="px-5 pt-5 pb-6 gap-5 rounded-none border-0" style={{ backgroundColor: "#1f1f1f" }}>
          <Header variant="dashboard" darkHero subtitle="Daily BP & Self-Monitoring" />

          <View className="gap-1">
            <Text className="text-sm" style={{ color: "#a3a3a3" }}>Personal Home Log</Text>
            <Text className="text-[28px] leading-[34px] font-semibold" style={{ color: "#fafafa" }}>
              Morning &amp; Evening BP
            </Text>
            <Text className="text-sm leading-5 mt-1" style={{ color: "#b5b5b5" }}>
              Record your own daily blood pressure and vitals at home. This stays separate from official clinic evaluations and helps your midwife monitor trends.
            </Text>
          </View>

          <View className="flex-row gap-3">
            {(["morning", "evening"] as const).map((slot) => {
              const entry = slot === "morning" ? todaySummary.morning : todaySummary.evening;
              const status = entry ? getBpCategory(entry.bp_systolic, entry.bp_diastolic) : null;
              const isMorning = slot === "morning";
              return (
                <Pressable
                  key={slot}
                  onPress={() => openLogSheet(slot)}
                  accessibilityRole="button"
                  accessibilityLabel={entry ? `Log another ${slot} reading` : `Log ${slot} blood pressure`}
                  className="flex-1 rounded-2xl p-3.5 gap-2.5 active:opacity-85"
                  style={{ backgroundColor: "#2c2c2c", borderWidth: 1, borderColor: "#3d3d3d" }}
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-1.5">
                      <Ionicons
                        name={isMorning ? "sunny-outline" : "moon-outline"}
                        size={17}
                        weight="bold"
                        color={isMorning ? "#fffe8c" : "#c4b5fd"}
                      />
                      <Text className="text-xs font-semibold uppercase tracking-wide" style={{ color: "#d4d4d8" }}>
                        {isMorning ? "Morning" : "Evening"}
                      </Text>
                    </View>
                    {status ? (
                      <View
                        className="rounded-full px-2 py-0.5"
                        style={{ backgroundColor: status.bg }}
                      >
                        <Text className="text-[11px] font-semibold" style={{ color: status.darkText }}>
                          {status.label}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {entry ? (
                    <View>
                      <Text className="text-xl font-bold" style={{ color: "#fafafa" }}>
                        {entry.bp_systolic}/{entry.bp_diastolic}
                      </Text>
                      <Text className="text-xs mt-0.5" style={{ color: "#a3a3a3" }}>
                        mmHg · Logged today
                      </Text>
                    </View>
                  ) : (
                    <View>
                      <Text className="text-base font-semibold" style={{ color: "#e5e5e5" }}>
                        Not logged
                      </Text>
                      <Text className="text-xs mt-0.5" style={{ color: "#fffe8c" }}>
                        Tap to record {isMorning ? "AM" : "PM"}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row gap-2.5">
            <Pressable
              onPress={() => openLogSheet()}
              accessibilityRole="button"
              className="flex-1 min-h-12 flex-row items-center justify-center gap-2 rounded-full px-4 active:opacity-85"
              style={{ backgroundColor: "#fffe8c" }}
            >
              <Ionicons name="add" weight="bold" size={19} color="#171717" />
              <Text className="text-sm font-semibold" style={{ color: "#171717" }}>Log BP &amp; Vitals</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                triggerLightHaptic();
                router.push("/(tabs)/vitals");
              }}
              accessibilityRole="button"
              className="min-h-12 flex-row items-center justify-center gap-1.5 rounded-full px-4 active:opacity-85"
              style={{ backgroundColor: "#303030" }}
            >
              <Ionicons name="pulse-outline" weight="bold" size={17} color="#fafafa" />
              <Text className="text-sm font-medium" style={{ color: "#fafafa" }}>Clinic Vitals</Text>
            </Pressable>
          </View>
        </Card>

        <View className="px-4 pt-5 gap-4">
          <View
            className="flex-row items-start gap-2.5 rounded-2xl p-3.5 border border-border"
            style={{ backgroundColor: isDark ? "#1c1c1e" : "#f8fafc" }}
          >
            <Ionicons name="information-circle-outline" size={19} color={isDark ? "#93c5fd" : "#1d4ed8"} />
            <Text className="flex-1 text-xs leading-5 text-muted-foreground">
              Self-monitored entries are labeled separately from staff clinical evaluations. If your BP reaches 140/90 mmHg or higher, your midwife is alerted automatically when online.
            </Text>
          </View>

          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-base font-semibold text-foreground">Self-Monitoring History</Text>
            <Text className="text-xs text-muted-foreground">{logs.length} {logs.length === 1 ? "entry" : "entries"}</Text>
          </View>

          <View className="flex-row gap-2">
            {([
              { key: "all", label: "All Readings" },
              { key: "morning", label: "Morning (AM)" },
              { key: "evening", label: "Evening (PM)" },
            ] as const).map((tab) => {
              const active = periodFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => {
                    triggerSelectionHaptic();
                    setPeriodFilter(tab.key);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  className="min-h-10 items-center justify-center rounded-full px-3.5 active:opacity-80"
                  style={{
                    backgroundColor: active ? "#1f1f1f" : isDark ? "#27272a" : "#f1f5f9",
                  }}
                >
                  <Text
                    className="text-xs font-semibold"
                    style={{ color: active ? "#fffe8c" : isDark ? "#d4d4d8" : "#475569" }}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {groupedLogs.length === 0 ? (
            <MobileEmptyState
              icon="fitness-outline"
              title="No self-monitoring logs yet"
              description="Start logging your morning and evening blood pressure so you and your midwife can track daily trends."
              action={
                <Pressable
                  onPress={() => openLogSheet()}
                  className="min-h-11 justify-center rounded-md bg-[#fffe8c] px-4 active:opacity-80"
                >
                  <Text className="text-sm font-semibold text-[#171717]">Log First Reading</Text>
                </Pressable>
              }
            />
          ) : (
            <View className="gap-5">
              {groupedLogs.map(([dateKey, dayLogs]) => (
                <View key={dateKey} className="gap-2.5">
                  <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1">
                    {formatDateHeading(dateKey)}
                  </Text>
                  <View className="gap-2.5">
                    {dayLogs.map((log) => {
                      const status = getBpCategory(log.bp_systolic, log.bp_diastolic);
                      const isMorning = log.period === "morning";
                      const isPending = log.sync_status === "pending";
                      const timeText = log.recorded_date
                        ? new Date(log.recorded_date).toLocaleTimeString("en-US", {
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : "";

                      return (
                        <View
                          key={log.log_id}
                          className="rounded-2xl border border-border bg-surface p-4 gap-3"
                        >
                          <View className="flex-row items-center justify-between gap-2">
                            <View className="flex-row items-center gap-2">
                              <View
                                className="size-9 rounded-xl items-center justify-center"
                                style={{
                                  backgroundColor: isMorning
                                    ? isDark ? "#422c0c" : "#fef9c3"
                                    : isDark ? "#2e1065" : "#ede9fe",
                                }}
                              >
                                <Ionicons
                                  name={isMorning ? "sunny-outline" : "moon-outline"}
                                  size={18}
                                  weight="bold"
                                  color={isMorning ? "#ca8a04" : "#7c3aed"}
                                />
                              </View>
                              <View>
                                <Text className="text-sm font-semibold text-foreground">
                                  {isMorning ? "Morning (AM)" : "Evening (PM)"}
                                </Text>
                                {timeText ? (
                                  <Text className="text-xs text-muted-foreground">{timeText}</Text>
                                ) : null}
                              </View>
                            </View>

                            <View className="flex-row items-center gap-2">
                              {status ? (
                                <View
                                  className="rounded-full px-2.5 py-1"
                                  style={{ backgroundColor: isDark ? status.bg : status.lightBg }}
                                >
                                  <Text
                                    className="text-xs font-semibold"
                                    style={{ color: isDark ? status.darkText : status.text }}
                                  >
                                    {status.label}
                                  </Text>
                                </View>
                              ) : null}
                              <Pressable
                                onPress={() => {
                                  triggerLightHaptic();
                                  setLogToDelete(log);
                                }}
                                accessibilityRole="button"
                                accessibilityLabel="Delete reading"
                                className="size-9 items-center justify-center rounded-full active:opacity-70"
                                style={{ backgroundColor: isDark ? "#27272a" : "#f1f5f9" }}
                              >
                                <Ionicons name="trash-outline" size={16} color={isDark ? "#a1a1aa" : "#64748b"} />
                              </Pressable>
                            </View>
                          </View>

                          <View className="flex-row flex-wrap items-baseline gap-x-4 gap-y-2">
                            <View>
                              <Text className="text-xs text-muted-foreground">Blood Pressure</Text>
                              <Text className="text-2xl font-bold text-foreground">
                                {log.bp_systolic}/{log.bp_diastolic}{" "}
                                <Text className="text-xs font-normal text-muted-foreground">mmHg</Text>
                              </Text>
                            </View>

                            {log.pulse_rate_bpm !== null && log.pulse_rate_bpm !== undefined ? (
                              <View>
                                <Text className="text-xs text-muted-foreground">Pulse</Text>
                                <Text className="text-base font-semibold text-foreground">
                                  {log.pulse_rate_bpm} bpm
                                </Text>
                              </View>
                            ) : null}

                            {log.weight_kg !== null && log.weight_kg !== undefined ? (
                              <View>
                                <Text className="text-xs text-muted-foreground">Weight</Text>
                                <Text className="text-base font-semibold text-foreground">
                                  {log.weight_kg} kg
                                </Text>
                              </View>
                            ) : null}

                            {log.temperature_celsius !== null && log.temperature_celsius !== undefined ? (
                              <View>
                                <Text className="text-xs text-muted-foreground">Temp</Text>
                                <Text className="text-base font-semibold text-foreground">
                                  {log.temperature_celsius} °C
                                </Text>
                              </View>
                            ) : null}

                            {log.fetal_movement_count !== null && log.fetal_movement_count !== undefined ? (
                              <View>
                                <Text className="text-xs text-muted-foreground">Baby Kicks</Text>
                                <Text className="text-base font-semibold text-foreground">
                                  {log.fetal_movement_count}
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          {log.symptoms ? (
                            <View className="flex-row flex-wrap gap-1.5">
                              {log.symptoms.split(",").map((sym) => {
                                const trimmed = sym.trim();
                                if (!trimmed) return null;
                                return (
                                  <View
                                    key={trimmed}
                                    className="rounded-full px-2.5 py-1"
                                    style={{ backgroundColor: isDark ? "#3f1d2e" : "#fff1f2" }}
                                  >
                                    <Text
                                      className="text-xs font-medium"
                                      style={{ color: isDark ? "#fda4af" : "#be123c" }}
                                    >
                                      {trimmed}
                                    </Text>
                                  </View>
                                );
                              })}
                            </View>
                          ) : null}

                          {log.notes ? (
                            <Text className="text-sm text-muted-foreground leading-5">
                              {log.notes}
                            </Text>
                          ) : null}

                          {isPending ? (
                            <View className="flex-row items-center gap-1.5 pt-1">
                              <Ionicons name="cloud-offline-outline" size={14} color="#d97706" />
                              <Text className="text-xs font-medium text-amber-600 dark:text-amber-400">
                                Queued to sync when online
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={sheetOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          if (!isSubmitting) setSheetOpen(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          className="flex-1 justify-end bg-black/60"
        >
          <Pressable className="flex-1" onPress={() => !isSubmitting && setSheetOpen(false)} />
          <View
            className="max-h-[90%] rounded-t-[24px] bg-background px-5 pt-2"
            style={{ paddingBottom: Math.max(insets.bottom + 16, 24) }}
          >
            <View className="mb-3 h-1 w-12 self-center rounded-full bg-muted/60" />
            <BottomSheetHeader
              title="Log Daily Vitals"
              description="Record your morning or evening blood pressure and how you feel."
              onClose={() => !isSubmitting && setSheetOpen(false)}
              closeLabel="Close vital log form"
            />

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 16, gap: 16 }}
            >
              <View className="gap-2">
                <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Time of Day
                </Text>
                <View className="flex-row gap-2.5">
                  {([
                    { value: "morning" as const, label: "Morning (AM)", icon: "sunny-outline" },
                    { value: "evening" as const, label: "Evening (PM)", icon: "moon-outline" },
                  ]).map((option) => {
                    const active = period === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        onPress={() => {
                          triggerSelectionHaptic();
                          setPeriod(option.value);
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        className="flex-1 min-h-12 flex-row items-center justify-center gap-2 rounded-xl border px-3"
                        style={{
                          backgroundColor: active ? "#1f1f1f" : isDark ? "#27272a" : "#f8fafc",
                          borderColor: active ? "#1f1f1f" : isDark ? "#3f3f46" : "#e2e8f0",
                        }}
                      >
                        <Ionicons
                          name={option.icon}
                          size={18}
                          weight="bold"
                          color={active ? "#fffe8c" : isDark ? "#a1a1aa" : "#64748b"}
                        />
                        <Text
                          className="text-sm font-semibold"
                          style={{ color: active ? "#fafafa" : isDark ? "#e4e4e7" : "#334155" }}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View className="gap-2">
                <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Blood Pressure (Required)
                </Text>
                <View className="flex-row gap-3">
                  <View className="flex-1 gap-1.5">
                    <Text className="text-xs font-medium text-foreground">Systolic (mmHg)</Text>
                    <TextInput
                      value={systolic}
                      onChangeText={setSystolic}
                      placeholder="120"
                      placeholderTextColor="#9ca3af"
                      keyboardType="number-pad"
                      maxLength={3}
                      className="min-h-12 rounded-xl border border-border bg-surface px-3.5 text-base font-semibold text-foreground"
                    />
                  </View>
                  <View className="flex-1 gap-1.5">
                    <Text className="text-xs font-medium text-foreground">Diastolic (mmHg)</Text>
                    <TextInput
                      value={diastolic}
                      onChangeText={setDiastolic}
                      placeholder="80"
                      placeholderTextColor="#9ca3af"
                      keyboardType="number-pad"
                      maxLength={3}
                      className="min-h-12 rounded-xl border border-border bg-surface px-3.5 text-base font-semibold text-foreground"
                    />
                  </View>
                </View>

                {liveBpStatus ? (
                  <View
                    className="flex-row items-start gap-2 rounded-xl px-3 py-2.5 mt-1"
                    style={{ backgroundColor: isDark ? liveBpStatus.bg : liveBpStatus.lightBg }}
                  >
                    <Ionicons
                      name={liveBpStatus.isAlert ? "alert-circle-outline" : "checkmark-circle-outline"}
                      size={18}
                      color={isDark ? liveBpStatus.darkText : liveBpStatus.text}
                    />
                    <Text
                      className="flex-1 text-xs leading-5 font-medium"
                      style={{ color: isDark ? liveBpStatus.darkText : liveBpStatus.text }}
                    >
                      {liveBpStatus.isAlert
                        ? "High blood pressure reading (≥ 140/90 mmHg). Please rest and contact your midwife or health center right away."
                        : `Classification: ${liveBpStatus.label}`}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View className="gap-2">
                <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Optional Daily Vitals
                </Text>
                <View className="flex-row gap-3">
                  <View className="flex-1 gap-1.5">
                    <Text className="text-xs font-medium text-foreground">Pulse (bpm)</Text>
                    <TextInput
                      value={pulse}
                      onChangeText={setPulse}
                      placeholder="78"
                      placeholderTextColor="#9ca3af"
                      keyboardType="number-pad"
                      maxLength={3}
                      className="min-h-11 rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground"
                    />
                  </View>
                  <View className="flex-1 gap-1.5">
                    <Text className="text-xs font-medium text-foreground">Weight (kg)</Text>
                    <TextInput
                      value={weight}
                      onChangeText={setWeight}
                      placeholder="60.5"
                      placeholderTextColor="#9ca3af"
                      keyboardType="decimal-pad"
                      maxLength={6}
                      className="min-h-11 rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground"
                    />
                  </View>
                </View>
                <View className="flex-row gap-3">
                  <View className="flex-1 gap-1.5">
                    <Text className="text-xs font-medium text-foreground">Temperature (°C)</Text>
                    <TextInput
                      value={temperature}
                      onChangeText={setTemperature}
                      placeholder="36.6"
                      placeholderTextColor="#9ca3af"
                      keyboardType="decimal-pad"
                      maxLength={5}
                      className="min-h-11 rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground"
                    />
                  </View>
                  <View className="flex-1 gap-1.5">
                    <Text className="text-xs font-medium text-foreground">Baby Kicks</Text>
                    <TextInput
                      value={kicks}
                      onChangeText={setKicks}
                      placeholder="10"
                      placeholderTextColor="#9ca3af"
                      keyboardType="number-pad"
                      maxLength={3}
                      className="min-h-11 rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground"
                    />
                  </View>
                </View>
              </View>

              <View className="gap-2">
                <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Symptoms (Optional)
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {SYMPTOM_OPTIONS.map((symptom) => {
                    const active = selectedSymptoms.includes(symptom);
                    return (
                      <Pressable
                        key={symptom}
                        onPress={() => toggleSymptom(symptom)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: active }}
                        className="rounded-full border px-3 py-1.5"
                        style={{
                          backgroundColor: active
                            ? isDark ? "#4c1d2e" : "#ffe4e6"
                            : isDark ? "#27272a" : "#f8fafc",
                          borderColor: active
                            ? "#e11d48"
                            : isDark ? "#3f3f46" : "#e2e8f0",
                        }}
                      >
                        <Text
                          className="text-xs font-medium"
                          style={{
                            color: active
                              ? isDark ? "#fda4af" : "#be123c"
                              : isDark ? "#d4d4d8" : "#475569",
                          }}
                        >
                          {symptom}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View className="gap-1.5">
                <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Notes (Optional)
                </Text>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="How are you feeling today?"
                  placeholderTextColor="#9ca3af"
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  className="min-h-20 rounded-xl border border-border bg-surface p-3.5 text-sm text-foreground"
                />
              </View>

              {formError ? (
                <View className="flex-row items-center gap-2 rounded-xl bg-rose-500/10 px-3 py-2.5">
                  <Ionicons name="alert-circle-outline" size={17} color="#dc2626" />
                  <Text className="flex-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {formError}
                  </Text>
                </View>
              ) : null}
            </ScrollView>

            <View className="flex-row gap-2.5 pt-3 border-t border-border">
              <Pressable
                onPress={() => !isSubmitting && setSheetOpen(false)}
                disabled={isSubmitting}
                accessibilityRole="button"
                className="flex-1 min-h-12 items-center justify-center rounded-xl border border-border bg-surface active:opacity-80"
              >
                <Text className="text-sm font-semibold text-foreground">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleSave}
                disabled={isSubmitting}
                accessibilityRole="button"
                className="flex-1 min-h-12 flex-row items-center justify-center gap-2 rounded-xl active:opacity-85 disabled:opacity-60"
                style={{ backgroundColor: "#fffe8c" }}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#171717" />
                ) : (
                  <Text className="text-sm font-semibold" style={{ color: "#171717" }}>
                    Save Reading
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal
        visible={Boolean(logToDelete)}
        animationType="fade"
        transparent={true}
        onRequestClose={() => {
          if (!isDeleting) setLogToDelete(null);
        }}
      >
        <View className="flex-1 items-center justify-center bg-black/60 px-6">
          <View className="w-full max-w-sm rounded-2xl border border-border bg-background p-5 gap-4">
            <View className="gap-1.5">
              <Text className="text-base font-semibold text-foreground">Delete Vital Reading?</Text>
              <Text className="text-sm text-muted-foreground leading-5">
                Remove your {logToDelete?.period === "morning" ? "Morning" : "Evening"} BP entry ({logToDelete?.bp_systolic}/{logToDelete?.bp_diastolic} mmHg)? This cannot be undone.
              </Text>
            </View>
            <View className="flex-row gap-2.5">
              <Pressable
                onPress={() => !isDeleting && setLogToDelete(null)}
                disabled={isDeleting}
                className="flex-1 min-h-11 items-center justify-center rounded-xl border border-border bg-surface active:opacity-80"
              >
                <Text className="text-sm font-semibold text-foreground">Cancel</Text>
              </Pressable>
              <Pressable
                onPress={confirmDelete}
                disabled={isDeleting}
                className="flex-1 min-h-11 items-center justify-center rounded-xl bg-rose-600 active:opacity-80 disabled:opacity-60"
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text className="text-sm font-semibold text-white">Delete</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
