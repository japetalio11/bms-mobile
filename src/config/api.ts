import { Platform } from "react-native";
import Constants from "expo-constants";

const getApiBaseUrl = (): string => {
  if (Platform.OS === "web" && process.env.EXPO_PUBLIC_WEB_API_PROXY === "true" && typeof window !== "undefined") {
    return window.location.origin;
  }

  let url = process.env.EXPO_PUBLIC_API_URL || "";

  if (!url) {
    const hostUri = Constants.expoConfig?.hostUri;
    if (hostUri && !hostUri.includes("localhost") && !hostUri.includes("127.0.0.1")) {
      const ip = hostUri.split(":")[0];
      return `http://${ip}:6700`;
    }
    return "https://bms-backend-g4gi.onrender.com";
  }

  if (Platform.OS === "android" && url.includes("localhost")) {
    return url.replace("localhost", "10.0.2.2");
  }

  return url;
};

export const API_BASE_URL = getApiBaseUrl();

export type LoginPayload = {
  identifier: string;
  password: string;
};

export type SendOtpPayload = {
  identifier: string;
  type: "email" | "sms";
  purpose: "registration" | "reset_password";
  provider: "email" | "sms";
};

export type VerifyOtpPayload = {
  identifier: string;
  code: string;
  purpose: "registration" | "reset_password";
};

export type RegisterPayload = {
  first_name: string;
  middle_name?: string;
  last_name: string;
  role: string;
  phone_number: string;
  email?: string;
  password: string;
  address?: string;
  facility_id?: string;
  otp: string;
};

export type SetupPasswordPayload = {
  identifier: string;
  otp: string;
  newPassword: string;
};

export type AuthUser = {
  user_id: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  role: string;
  email?: string;
  phone_number?: string;
  address?: string;
  profile_url?: string;
  facility_id?: string | null;
  facility_name?: string;
  facility?: {
    facility_id: string;
    facility_name: string;
    address?: string;
    contact_number?: string;
  } | null;
};

export type MotherRecord = {
  mother_id: string;
  user_id: string;
  family_serial_no?: string;
  birth_date?: string;
  age?: number;
  civil_status?: string;
  blood_type?: string;
  assigned_worker_id?: string | null;
  created_by_id?: string | null;
  assignedWorker?: {
    user_id: string;
    first_name: string;
    last_name: string;
    middle_name?: string;
    role: string;
    email?: string;
    phone_number?: string;
    profile_url?: string;
  } | null;
  creator?: {
    user_id: string;
    first_name: string;
    last_name: string;
    role: string;
  } | null;
  pregnancies?: PregnancyRecord[];
};

export type PregnancyRecord = {
  pregnancy_id: string;
  mother_id: string;
  date_of_registration: string;
  lmp_date: string;
  gravida: number;
  parity: number;
  pregnancy_status: string;
  prenatalVisits?: PrenatalVisitRecord[];
  deliveryOutcomes?: DeliveryOutcomeRecord[];
};

export type NewbornRecord = {
  newborn_id: string;
  delivery_id: string;
  sex: string;
  birth_weight_kg: number | string;
  status_at_birth: string;
  apgar_score: number;
  created_at?: string;
};

export type DeliveryOutcomeRecord = {
  delivery_id: string;
  pregnancy_id: string;
  delivery_date: string;
  place_of_delivery: string;
  mode_of_delivery: string;
  duration_of_labor_hours?: number | string;
  blood_loss_ml?: number;
  delivery_complications?: string;
  newbornRecords?: NewbornRecord[];
};

export type PrenatalVisitRecord = {
  visit_id: string;
  pregnancy_id: string;
  visit_date: string;
  trimester: number;
  visit_number: number;
  age_of_gestation_weeks: number;
  weight_kg: number | string;
  temperature_celsius: number | string;
  pulse_rate_bpm: number;
  bp_diastolic: number;
  bp_systolic: number;
  fundic_height_cm?: number | string;
  fetal_heart_tone_bpm?: number;
  chief_complaint?: string;
  risk_level_assessed?: string;
};

export type AppointmentRecord = {
  appointment_id: string;
  user_id: string;
  facility_id?: string;
  appointment_date: string;
  appointment_time: string;
  appointment_type: string;
  reason?: string;
  status: string;
  queue_number?: number | null;
  slot_queue_number?: number | null;
  slot_total?: number | null;
  daily_total?: number | null;
  daily_warning_limit?: number | null;
};

export type DailyAppointmentStatus = {
  facility_id: string;
  date: string;
  time: string | null;
  total_scheduled_today: number;
  daily_warning_limit: number;
  is_warning_reached: boolean;
  next_daily_queue_number: number;
  slot_scheduled_count: number;
  next_slot_queue_number: number;
};

export type SupplementRecord = {
  supplement_id: string;
  pregnancy_id: string;
  visit_id: string;
  supplement_type: string;
  tablets_given_count: number;
  date_given: string;
  is_completed: boolean;
};

export type LabScreeningRecord = {
  screening_id: string;
  pregnancy_id: string;
  visit_id: string;
  screening_type: string;
  result: string;
  file_url?: string;
  date_of_screening: string;
  remarks?: string;
  sync_status?: string;
};

export type AuthResponse = {
  message: string;
  token: string;
  user: AuthUser;
};

function assertMotherAuthResponse(data: AuthResponse, action: string): AuthResponse {
  if (!data?.token || !data.user?.user_id || !data.user.role) {
    throw new Error(`The server returned an incomplete response while ${action}. Please try again.`);
  }

  if (data.user.role.trim().toLowerCase() !== "mother") {
    throw new Error(
      `This mobile app is for mother accounts. This account is registered as '${data.user.role}'.`
    );
  }

  return data;
}

export type GoogleAuthPayload = {
  idToken?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  profile_url?: string;
  role?: string;
  is_signup?: boolean;
  auto_register?: boolean;
};

export async function googleAuthApi(payload: GoogleAuthPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Google authentication failed");
  }

  return assertMotherAuthResponse(data, "signing in with Google");
}

export async function loginApi(payload: LoginPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    const err: any = new Error(data.error || data.message || "Failed to log in");
    err.requiresPasswordSetup = data.requiresPasswordSetup;
    err.identifier = data.identifier;
    throw err;
  }

  return assertMotherAuthResponse(data, "signing in");
}

export async function sendOtpApi(payload: SendOtpPayload): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/send/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || data.error || "Failed to send OTP code");
  }

  return data;
}

export async function verifyOtpApi(payload: VerifyOtpPayload): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/send/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Invalid OTP code");
  }

  return data;
}

export async function registerApi(payload: RegisterPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Registration failed");
  }

  return assertMotherAuthResponse(data, "creating your account");
}

export async function setupPasswordApi(payload: SetupPasswordPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/setup-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Password setup failed");
  }

  return assertMotherAuthResponse(data, "setting up your password");
}

export type ResetPasswordPayload = {
  identifier: string;
  otp: string;
  newPassword: string;
};

export async function resetPasswordApi(payload: ResetPasswordPayload): Promise<AuthResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Password reset failed");
  }

  if (data.user && data.user.role && data.user.role.toLowerCase() !== "mother") {
    throw new Error("Account found, but it is not registered as a Mother account.");
  }

  return data;
}

export async function getMotherProfileApi(
  token: string
): Promise<{ result: { mother_id?: string; user?: AuthUser; pregnancies?: PregnancyRecord[] } }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/mother/profile`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Failed to fetch mother profile");
  }

  return data;
}

export async function updateMotherProfileApi(
  payload: any,
  token: string
): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/mother/profile/update`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Failed to update profile");
  }

  return data;
}

export async function getAppointmentsByUserApi(
  userId: string,
  token: string
): Promise<AppointmentRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/appointment/get/user/${userId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();
  if (!response.ok) {
    return [];
  }

  const list = data.result || data.data || data;
  return Array.isArray(list) ? list : [];
}

export async function getDailyAppointmentStatusApi(
  facilityId: string,
  date: string,
  time: string | undefined,
  token: string
): Promise<DailyAppointmentStatus | null> {
  try {
    const params = new URLSearchParams({ facility_id: facilityId, date });
    if (time) params.set("time", time);
    const response = await fetch(`${API_BASE_URL}/api/v1/appointment/daily-status?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data?.data || data || null;
  } catch {
    return null;
  }
}

export async function createAppointmentApi(
  payload: any,
  token: string
): Promise<AppointmentRecord> {
  const response = await fetch(`${API_BASE_URL}/api/v1/appointment/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Failed to create appointment");
  }

  return data.result || data.data || data;
}

export async function cancelAppointmentApi(
  appointmentId: string,
  token: string
): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/appointment/cancel/${appointmentId}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Failed to cancel appointment");
  }

  return data;
}

export async function getSupplementsByMotherApi(
  motherId: string,
  token: string
): Promise<SupplementRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/supplement/get/mother/${motherId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();
  if (!response.ok) {
    return [];
  }

  const list = data.result || data.data || data;
  return Array.isArray(list) ? list : [];
}

export async function updateSupplementStatusApi(
  payload: { supplement_id: string; is_completed: boolean },
  token: string
): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/supplement/update`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Failed to update supplement");
  }

  return data;
}

export async function getLabScreeningsByMotherApi(
  motherId: string,
  token: string
): Promise<LabScreeningRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/lab-screening/get/mother/${motherId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();
  if (!response.ok) {
    return [];
  }

  const list = data.result || data.data || data;
  return Array.isArray(list) ? list : [];
}

export async function getMotherEhrDocumentsApi(motherId: string, token: string): Promise<any[]> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/api/v1/ehr/getAll?mother_id=${encodeURIComponent(motherId)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const data = await response.json();
    if (!response.ok) {
      return [];
    }
    const list = data.data || data.result || data;
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function formatFormDataFile(
  uri?: string | null,
  name?: string | null,
  type?: string | null
) {
  if (!uri || typeof uri !== "string" || !uri.trim()) {
    throw new Error("Invalid file URI. Unable to attach file.");
  }

  const cleanUri = uri.trim();
  let cleanName = name && typeof name === "string" && name.trim() ? name.trim() : "";
  if (!cleanName) {
    const uriPath = cleanUri.split("/").pop()?.split("?")[0];
    cleanName = uriPath || `file_${Date.now()}`;
  }

  let cleanType = type && typeof type === "string" && type.trim() ? type.trim() : "";
  if (!cleanType || cleanType === "*/*") {
    const ext = cleanName.split(".").pop()?.toLowerCase();
    if (ext === "jpg" || ext === "jpeg") cleanType = "image/jpeg";
    else if (ext === "png") cleanType = "image/png";
    else if (ext === "gif") cleanType = "image/gif";
    else if (ext === "webp") cleanType = "image/webp";
    else if (ext === "pdf") cleanType = "application/pdf";
    else if (ext === "doc" || ext === "docx") cleanType = "application/msword";
    else if (ext === "xls" || ext === "xlsx") cleanType = "application/vnd.ms-excel";
    else if (ext === "txt") cleanType = "text/plain";
    else cleanType = "application/octet-stream";
  }

  return {
    uri: cleanUri,
    name: cleanName,
    type: cleanType,
  };
}

export function getFullFileUrl(url?: string | null, localUri?: string | null): string | null {
  if (localUri) return localUri;
  if (!url) return null;

  if (url.startsWith("data:") || url.startsWith("blob:")) {
    return url;
  }

  let normalizedUrl = url;
  if (normalizedUrl.includes("localhost:") || normalizedUrl.includes("127.0.0.1:")) {
    normalizedUrl = normalizedUrl.replace(/http:\/\/(localhost|127\.0\.0\.1):\d+/, API_BASE_URL);
  }

  if (
    normalizedUrl.startsWith("http://") ||
    normalizedUrl.startsWith("https://") ||
    normalizedUrl.startsWith("file://")
  ) {
    return normalizedUrl;
  }

  return `${API_BASE_URL}${normalizedUrl.startsWith("/") ? "" : "/"}${normalizedUrl}`;
}

export async function uploadLabFileApi(
  formData: FormData,
  token: string
): Promise<{ fileUrl: string; file_url: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/v1/lab-screening/upload`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          const file_url = data.file_url || data.fileUrl || "";
          resolve({
            fileUrl: file_url,
            file_url: file_url,
            ...data,
          });
        } else {
          reject(new Error(data.error || data.message || `Upload failed (HTTP ${xhr.status})`));
        }
      } catch {
        reject(new Error(`Upload failed (HTTP ${xhr.status})`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network upload request failed."));
    };

    xhr.send(formData);
  });
}

export async function createLabScreeningApi(
  payload: any,
  token: string
): Promise<LabScreeningRecord> {
  const response = await fetch(`${API_BASE_URL}/api/v1/lab-screening/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Failed to register lab record");
  }

  return data.data || data.result || data;
}

export async function deleteLabScreeningApi(
  screeningId: string,
  token: string
): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/lab-screening/delete/${screeningId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Failed to delete lab record");
  }

  return data;
}

export async function deleteEhrDocumentApi(
  documentId: string,
  token: string
): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/ehr/delete/${documentId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Failed to delete document");
  }

  return data;
}

export async function changePasswordApi(
  payload: { currentPassword: string; newPassword: string },
  token: string
): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/change-password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Failed to change password");
  }

  return data;
}

export async function deleteAccountApi(
  motherId: string,
  token: string
): Promise<{ message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/mother/deactivate/${motherId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Failed to delete account");
  }

  return data;
}

export type InAppMessage = {
  message_id: string;
  sender_id: string;
  receiver_id: string;
  message_type: string;
  message_content: string;
  message_date: string;
  is_read: boolean;
  sender?: {
    user_id: string;
    first_name: string;
    last_name: string;
    role: string;
    profile_url?: string;
  };
  receiver?: {
    user_id: string;
    first_name: string;
    last_name: string;
    role: string;
    profile_url?: string;
  };
};

export type ChatContact = {
  user_id: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  role: string;
  phone_number?: string;
  email?: string;
  profile_url?: string;
  is_active?: boolean;
  facility_id?: string;
  facility?: {
    facility_id: string;
    facility_name: string;
    type?: string;
  };
};

export async function getFacilityStaffApi(
  token: string,
  facilityId?: string
): Promise<ChatContact[]> {
  const query = facilityId ? `?facility_id=${facilityId}` : "";
  const response = await fetch(`${API_BASE_URL}/api/v1/user/facility${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();
  if (!response.ok) {
    return [];
  }

  return Array.isArray(data.result) ? data.result : [];
}

export async function uploadMessageFileApi(
  formData: FormData,
  token: string
): Promise<{ fileUrl: string; fileName: string; fileType: string; fileSize?: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/v1/message/upload`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data);
        } else {
          reject(new Error(data.error || data.message || `Upload failed (HTTP ${xhr.status})`));
        }
      } catch {
        reject(new Error(`Upload failed (HTTP ${xhr.status})`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network upload request failed."));
    };

    xhr.send(formData);
  });
}

export async function uploadAvatarApi(
  formData: FormData,
  token: string
): Promise<{ fileUrl: string; fileName: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/v1/mother/avatar/upload`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data);
        } else {
          reject(
            new Error(data.error || data.message || `Avatar upload failed (HTTP ${xhr.status})`)
          );
        }
      } catch {
        reject(new Error(`Avatar upload failed (HTTP ${xhr.status})`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network avatar upload request failed."));
    };

    xhr.send(formData);
  });
}

export async function markMessagesAsReadApi(senderId: string, token: string): Promise<void> {
  await fetch(`${API_BASE_URL}/api/v1/message/markAllAsRead`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ sender_id: senderId }),
  }).catch(() => {});
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

export async function getMessagesApi(
  token: string
): Promise<{ data: InAppMessage[]; contact?: ChatContact; hasFacility?: boolean }> {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/v1/message/getAll`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
    8000
  );

  const data = await response.json();
  if (!response.ok) {
    return { data: [], hasFacility: false };
  }

  return {
    data: Array.isArray(data.data) ? data.data : [],
    contact: data.contact,
    hasFacility: data.hasFacility,
  };
}

export async function sendMessageApi(
  payload: { receiver_id?: string; message_content: string; message_type?: string },
  token: string
): Promise<InAppMessage> {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/v1/message/create`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        ...payload,
        message_date: new Date().toISOString(),
      }),
    },
    8000
  );

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Failed to send message");
  }

  return data.data || data;
}

export async function updatePushTokenApi(
  token: string,
  fcmToken: string
): Promise<{ success: boolean; message: string }> {
  const response = await fetch(`${API_BASE_URL}/api/v1/user/push-token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ fcmToken }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data.error ||
        data.message ||
        `Failed to register push token with backend (HTTP ${response.status})`
    );
  }

  return data;
}

export type NotificationRecord = {
  notification_id: string;
  user_id: string;
  notification_type: string;
  notification_message: string;
  notification_date: string;
  is_read: boolean;
  sender?: string;
  category?: string;
};

export async function getNotificationsApi(
  userId: string,
  token: string
): Promise<NotificationRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/notification/get/user/${userId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Failed to fetch notifications");
  }

  return data.notifications || data.data || [];
}

export async function getUnreadNotificationCountApi(
  userId: string,
  token: string
): Promise<number> {
  const response = await fetch(`${API_BASE_URL}/api/v1/notification/unread/count/${userId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    return 0;
  }

  return typeof data.unreadCount === "number" ? data.unreadCount : 0;
}

export async function markAllNotificationsReadApi(userId: string, token: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/notification/mark/read/${userId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || data.message || "Failed to mark notifications as read");
  }
}

export async function updateNotificationReadApi(
  notificationId: string,
  isRead: boolean,
  token: string
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/notification/update/${notificationId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ is_read: isRead }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || data.message || "Failed to update notification");
  }
}

export type MotherShareTokenResponse = {
  share_id: string;
  share_token: string;
  pin_code: string;
  web_url: string;
  short_url?: string;
  is_active: boolean;
  created_at: string;
  expires_at?: string | null;
  access_count?: number;
};

export async function getMotherShareTokenApi(
  token: string,
  motherId?: string
): Promise<MotherShareTokenResponse> {
  const url = motherId
    ? `${API_BASE_URL}/api/v1/mother/share-token?mother_id=${encodeURIComponent(motherId)}`
    : `${API_BASE_URL}/api/v1/mother/share-token`;

  const response = await fetch(url, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Failed to retrieve share token");
  }

  return data.data;
}


export async function regenerateMotherShareTokenApi(
  token: string,
  motherId?: string
): Promise<MotherShareTokenResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/mother/share-token/regenerate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(motherId ? { mother_id: motherId } : {}),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Failed to regenerate share PIN");
  }

  return data.data;
}

export type FacilityScheduleItem = {
  schedule_id?: string;
  facility_id: string;
  available_date: string;
  available_time_slot?: string | null;
  is_available: boolean;
  max_slots?: number;
  booked_slots?: number;
};

export async function getFacilityScheduleApi(
  facilityId: string,
  token: string
): Promise<FacilityScheduleItem[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/calendar/facility/${facilityId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const data = await response.json();
  if (!response.ok) {
    return [];
  }

  return Array.isArray(data?.data) ? data.data : [];
}

export async function getStaffScheduleApi(
  staffId: string,
  token: string
): Promise<{ days: string[]; intervals: { start: string; end: string }[] } | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/user/${staffId}/schedule`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) {
      const data = await response.json();
      const sched = data?.schedule || data?.data || data;
      const days = Array.isArray(sched?.days) ? sched.days : (Array.isArray(data?.days) ? data.days : null);
      if (Array.isArray(days)) {
        return {
          days,
          intervals: sched?.intervals || [{ start: sched?.start_time || "08:00", end: sched?.end_time || "17:00" }],
        };
      }
    }
  } catch {}

  return null;
}



export type SelfMonitoringLogRecord = {
  log_id: string;
  mother_id?: string;
  pregnancy_id?: string | null;
  recorded_date: string;
  period: "morning" | "evening";
  bp_systolic: number;
  bp_diastolic: number;
  pulse_rate_bpm?: number | null;
  weight_kg?: number | string | null;
  temperature_celsius?: number | string | null;
  fetal_movement_count?: number | null;
  symptoms?: string | null;
  notes?: string | null;
  sync_status?: string;
  created_at?: string;
  updated_at?: string;
};

export type CreateSelfMonitoringPayload = {
  recorded_date?: string;
  period: "morning" | "evening";
  bp_systolic: number;
  bp_diastolic: number;
  pulse_rate_bpm?: number | null;
  weight_kg?: number | null;
  temperature_celsius?: number | null;
  fetal_movement_count?: number | null;
  symptoms?: string | null;
  notes?: string | null;
};

export async function getMySelfMonitoringLogsApi(
  token: string
): Promise<SelfMonitoringLogRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/v1/self-monitoring/me`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Failed to load self-monitoring logs");
  }

  return Array.isArray(data?.data) ? data.data : [];
}

export async function createSelfMonitoringLogApi(
  payload: CreateSelfMonitoringPayload,
  token: string
): Promise<SelfMonitoringLogRecord> {
  const response = await fetch(`${API_BASE_URL}/api/v1/self-monitoring`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || data.message || "Failed to save vital log");
  }

  return data.data;
}

export async function deleteSelfMonitoringLogApi(
  logId: string,
  token: string
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/v1/self-monitoring/${encodeURIComponent(logId)}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok && response.status !== 404) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || data.message || "Failed to delete vital log");
  }
}
