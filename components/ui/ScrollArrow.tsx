/**
 * Floating round arrow for long lists. While more content waits below it
 * points down with a gentle bounce and scrolls one screen on tap; once the
 * reader has scrolled away from the top it flips to "back to top".
 *
 * Feed it the list's scroll metrics with `onScroll` / `onContentSizeChange`
 * / `onLayout`, and give it the list's scroll function.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Platform, StyleSheet } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
} from "react-native-reanimated";

import PressableScale from "@/components/ui/PressableScale";
import { useDeenTheme } from "@/hooks/use-deen-theme";

interface ScrollArrowProps {
  offsetY: number;
  contentHeight: number;
  viewportHeight: number;
  onScrollTo: (y: number) => void;
  bottom: number;
}

const TOP_THRESHOLD = 280;

export default function ScrollArrow({
  offsetY,
  contentHeight,
  viewportHeight,
  onScrollTo,
  bottom,
}: ScrollArrowProps) {
  const t = useDeenTheme();
  const { t: translate } = useTranslation();
  const reducedMotion = useReducedMotion();
  const canScroll = contentHeight > viewportHeight + 40;
  const atEnd = offsetY + viewportHeight >= contentHeight - 40;
  const mode: "down" | "up" | null = !canScroll
    ? null
    : offsetY > TOP_THRESHOLD
      ? "up"
      : atEnd
        ? null
        : "down";

  // Gentle nudge downward while pointing down.
  const bounce = useSharedValue(0);
  useEffect(() => {
    if (mode === "down" && !reducedMotion) {
      bounce.value = withRepeat(
        withSequence(withTiming(5, { duration: 600 }), withTiming(0, { duration: 600 })),
        -1,
        false
      );
    } else {
      cancelAnimation(bounce);
      bounce.value = withTiming(0, { duration: 150 });
    }
  }, [mode, reducedMotion, bounce]);
  const bounceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bounce.value }],
  }));

  if (!mode) return null;

  const handlePress = () => {
    if (Platform.OS !== "web") Haptics.selectionAsync();
    onScrollTo(mode === "up" ? 0 : offsetY + viewportHeight * 0.8);
  };

  return (
    <Animated.View
      key={mode}
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(160)}
      style={[styles.wrap, { bottom }]}
      pointerEvents="box-none"
    >
      <PressableScale
        onPress={handlePress}
        scaleTo={0.9}
        accessibilityRole="button"
        accessibilityLabel={translate(mode === "up" ? "common.backToTop" : "common.scrollForMore")}
        style={[
          styles.button,
          {
            backgroundColor: t.scheme === "dark" ? t.bgRaised : "#FFFFFF",
            borderColor: t.border,
            shadowOpacity: t.scheme === "dark" ? 0.3 : 0.14,
          },
        ]}
      >
        <Animated.View style={bounceStyle}>
          <Ionicons name={mode === "up" ? "arrow-up" : "arrow-down"} size={20} color={t.text} />
        </Animated.View>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", right: 20 },
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 14,
    elevation: 6,
  },
});
