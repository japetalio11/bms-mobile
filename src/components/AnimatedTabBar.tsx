import { useEffect, useState } from "react";
import { View, Pressable, Text } from "react-native";
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

const TAB_ITEM_SIZE = 54;

type TabBarItemProps = {
  isFocused: boolean;
  options: any;
  onPress: () => void;
  onLongPress: () => void;
};

function TabBarItem({ isFocused, options, onPress, onLongPress }: TabBarItemProps) {
  const iconColor = isFocused ? "#111111" : "#f5f5f5";

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={options.title}
      style={{
        flex: 1,
        height: TAB_ITEM_SIZE,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row",
        gap: 8,
      }}
    >
      {options.tabBarIcon?.({
        color: iconColor,
        size: 22,
        focused: isFocused,
      })}
      {isFocused && <Text style={{ color: iconColor, fontSize: 14, fontFamily: "Manrope-Medium" }}>{options.title}</Text>}
    </Pressable>
  );
}

export function AnimatedTabBar({ state, descriptors, navigation }: any) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [barWidth, setBarWidth] = useState(0);
  const activePosition = useSharedValue(0);

  const visibleRoutes = state.routes.filter((route: any) => {
    const { options } = descriptors[route.key] || {};
    return options?.href !== null && (route.name === "index" || route.name === "monitoring" || route.name === "records");
  });

  const activeRouteName = state.routes[state.index]?.name;
  const currentTab =
    activeRouteName === "records"
      ? "records"
      : activeRouteName === "monitoring"
        ? "monitoring"
        : "index";
  const activeIndex = Math.max(0, visibleRoutes.findIndex((route: any) => route.name === currentTab));
  const tabCount = Math.max(1, visibleRoutes.length);

  useEffect(() => {
    activePosition.value = withTiming(activeIndex, { duration: 200 });
  }, [activeIndex, activePosition]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: activePosition.value * Math.max(0, (barWidth - 18) / tabCount) }],
  }));

  return (
    <View
      style={{
        position: "absolute",
        bottom: Math.max(insets.bottom, 8),
        left: 12,
        right: 12,
        height: 72,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 9,
        gap: 2,
        borderRadius: 999,
        backgroundColor: "#111111",
      }}
      onLayout={(event) => {
        const width = event.nativeEvent.layout.width;
        if (width > 0 && Math.abs(width - barWidth) > 1) {
          setBarWidth(width);
        }
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          indicatorStyle,
          {
            position: "absolute",
            left: 9,
            width: Math.max(0, (barWidth - 18) / tabCount),
            height: TAB_ITEM_SIZE,
            borderRadius: 999,
            backgroundColor: "#f5f5f5",
          },
        ]}
      />
      {visibleRoutes.map((route: any) => {
        const { options } = descriptors[route.key];
        const isFocused = route.name === currentTab;

        const onPress = () => {
          const event = navigation?.emit?.({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });

          if (!isFocused && !event?.defaultPrevented) {
            if (navigation?.navigate) {
              navigation.navigate(route.name);
            } else {
              router.navigate(
                (route.name === "records"
                  ? "/(tabs)/records"
                  : route.name === "monitoring"
                    ? "/(tabs)/monitoring"
                    : "/(tabs)") as never
              );
            }
          }
        };

        const onLongPress = () => {
          navigation?.emit?.({
            type: "tabLongPress",
            target: route.key,
          });
        };

        return (
          <TabBarItem
            key={route.key}
            isFocused={isFocused}
            options={options}
            onPress={onPress}
            onLongPress={onLongPress}
          />
        );
      })}
    </View>
  );
}
