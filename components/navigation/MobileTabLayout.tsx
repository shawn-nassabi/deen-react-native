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
import GlassSurface from "@/components/ui/GlassSurface";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

type IoniconName = React.ComponentProps<typeof Ionicons>["name"];

interface TabIconProps {
  focused: boolean;
  color: string;
  icon: IoniconName;
}

/** Tab icon that gives a small spring "pop" when its tab becomes active. */
function TabIcon({ focused, color, icon }: TabIconProps) {
  const scale = useSharedValue(1);

  useEffect(() => {
    if (focused) {
      scale.value = withSequence(
        withSpring(1.1, { damping: 12, stiffness: 420, mass: 0.5 }),
        withSpring(1, { damping: 12, stiffness: 260, mass: 0.6 })
      );
    }
  }, [focused, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      {/* Outline icons in both states keep one stroke weight; colour alone
          marks the active tab. */}
      <Ionicons name={icon} size={22} color={color} />
    </Animated.View>
  );
}

export default function MobileTabLayout() {
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const isDark = colorScheme === "dark";
  const theme = useDeenTheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.tabActive,
        tabBarInactiveTintColor: theme.tabInactive,
        headerShown: false,
        tabBarButton: HapticTab,
        // Step aside while typing so the composer sits right above the keyboard.
        tabBarHideOnKeyboard: true,
        tabBarBackground: () => (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, styles.glassClip]}
          >
            <GlassSurface
              fallbackIntensity={72}
              tintColor={theme.tabBarTint}
              style={[StyleSheet.absoluteFill, { borderRadius: 32 }]}
              fallbackStyle={{ backgroundColor: theme.tabBarTint }}
            />
          </View>
        ),
        tabBarStyle: {
          position: "absolute",
          marginHorizontal: TAB_BAR_SIDE_INSET,
          bottom: getTabBarBottomOffset(insets.bottom),
          height: TAB_BAR_HEIGHT,
          paddingTop: 6,
          paddingBottom: 6,
          borderRadius: 32,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          backgroundColor: "transparent",
          elevation: 0,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: isDark ? 0.18 : 0.06,
          shadowRadius: 16,
        },
        tabBarItemStyle: {
          marginHorizontal: 2,
          marginVertical: 2,
          borderRadius: 26,
          overflow: "hidden",
        },
        tabBarActiveBackgroundColor: theme.tabActiveBg,
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: "500", marginTop: 1 },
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
              icon="chatbubble-outline"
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
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  glassClip: { borderRadius: 32, overflow: "hidden" },
});
