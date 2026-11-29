import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import React, { useEffect } from "react";
import { Platform, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HapticTab } from "@/components/haptic-tab";
import {
  TAB_BAR_HEIGHT,
  TAB_BAR_SIDE_INSET,
  getTabBarBottomOffset,
} from "@/components/navigation/tabBarMetrics";
import PlatformBlurView from "@/components/ui/PlatformBlurView";
import { HomeColors } from "@/constants/homeDesign";
import { useColorScheme } from "@/hooks/use-color-scheme";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

interface TabIconProps {
  focused: boolean;
  color: string;
  icon: IoniconName;
  activeIcon: IoniconName;
}

/** Tab icon that gives a small spring "pop" when its tab becomes active. */
function TabIcon({ focused, color, icon, activeIcon }: TabIconProps) {
  const scale = useSharedValue(1);

  useEffect(() => {
    if (focused) {
      scale.value = withSequence(
        withSpring(1.18, { damping: 10, stiffness: 420, mass: 0.5 }),
        withSpring(1, { damping: 12, stiffness: 260, mass: 0.6 })
      );
    }
  }, [focused, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Ionicons name={focused ? activeIcon : icon} size={25} color={color} />
    </Animated.View>
  );
}

export default function MobileTabLayout() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const isDark = colorScheme === "dark";

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: HomeColors.tabActive,
        tabBarInactiveTintColor: isDark ? "#f4f4f4" : "#111111",
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarHideOnKeyboard: Platform.OS === "android",
        tabBarBackground: () => (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.glassClip]}
          >
            <PlatformBlurView
              tint={isDark ? "dark" : "light"}
              intensity={72}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ),
        tabBarStyle: {
          position: "absolute",
          marginHorizontal: TAB_BAR_SIDE_INSET,
          bottom: getTabBarBottomOffset(insets.bottom),
          height: TAB_BAR_HEIGHT,
          paddingTop: 7,
          paddingBottom: 7,
          borderRadius: 40,
          borderWidth: 1,
          borderColor: isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.08)",
          borderTopWidth: 1,
          backgroundColor: "transparent",
          elevation: 0,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: isDark ? 0.24 : 0.12,
          shadowRadius: 14,
        },
        tabBarItemStyle: {
          marginHorizontal: 3,
          marginVertical: 4,
          borderRadius: 30,
          overflow: "hidden",
        },
        tabBarActiveBackgroundColor: isDark
          ? "rgba(255,255,255,0.12)"
          : "rgba(118,118,128,0.14)",
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon="home-outline"
              activeIcon="home"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: "Chat",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon="chatbubble-ellipses-outline"
              activeIcon="chatbubble-ellipses"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="hikmah"
        options={{
          title: "Hikmah",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon="leaf-outline"
              activeIcon="leaf"
            />
          ),
        }}
      />
      <Tabs.Screen
        name="references"
        options={{
          title: "Library",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon="library-outline"
              activeIcon="library"
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  glassClip: { borderRadius: 40, overflow: "hidden" },
});
