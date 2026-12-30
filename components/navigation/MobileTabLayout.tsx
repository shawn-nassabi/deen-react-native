import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, Platform, Pressable, StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  TAB_BAR_HEIGHT,
  TAB_BAR_SIDE_INSET,
  getTabBarBottomOffset,
} from "@/components/navigation/tabBarMetrics";
import { useDeenTheme } from "@/hooks/use-deen-theme";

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

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>
>[0];

/**
 * Dark floating pill. The active tab becomes a light pill with icon and
 * label; the others show their icon only.
 */
function PillTabBar({ state, descriptors, navigation }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const theme = useDeenTheme();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setKeyboardOpen(true)
    );
    const hide = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setKeyboardOpen(false)
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (keyboardOpen) return null;

  return (
    <View
      style={[
        styles.bar,
        {
          bottom: getTabBarBottomOffset(insets.bottom),
          backgroundColor: theme.tabBarTint,
          shadowOpacity: theme.scheme === "dark" ? 0.4 : 0.22,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const label = (options.title ?? route.name) as string;
        const color = focused ? theme.tabActive : theme.tabInactive;
        const onPress = () => {
          const event = navigation.emit({
            type: "tabPress",
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            if (Platform.OS === "ios") {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
            navigation.navigate(route.name, route.params);
          }
        };
        return (
          <AnimatedPressable
            key={route.key}
            layout={LinearTransition.springify().damping(20).stiffness(220)}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={onPress}
            style={[
              styles.item,
              focused && [styles.itemActive, { backgroundColor: theme.tabActiveBg }],
            ]}
          >
            {options.tabBarIcon?.({ focused, color, size: 22 })}
            {focused ? (
              <Animated.Text
                entering={FadeIn.delay(90).duration(200)}
                style={[styles.label, { color }]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
              >
                {label}
              </Animated.Text>
            ) : null}
          </AnimatedPressable>
        );
      })}
    </View>
  );
}

export default function MobileTabLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      tabBar={(props) => <PillTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: { position: "absolute" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabs.home"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon={focused ? "home" : "home-outline"}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: t("tabs.chat"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon={focused ? "chatbubble" : "chatbubble-outline"}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="hikmah"
        options={{
          title: t("tabs.hikmah"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon={focused ? "leaf" : "leaf-outline"}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="references"
        options={{
          title: t("tabs.library"),
          tabBarIcon: ({ color, focused }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon={focused ? "library" : "library-outline"}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: TAB_BAR_SIDE_INSET,
    right: TAB_BAR_SIDE_INSET,
    height: TAB_BAR_HEIGHT,
    borderRadius: TAB_BAR_HEIGHT / 2,
    flexDirection: "row",
    alignItems: "center",
    padding: 7,
    gap: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 22,
    elevation: 10,
  },
  item: {
    flex: 1,
    height: "100%",
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 7,
  },
  itemActive: {
    flex: 2.2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  label: { fontSize: 15, fontWeight: "600", letterSpacing: -0.2 },
});
