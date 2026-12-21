/**
 * Inline "Deen is thinking" row: a small Deen mark that breathes slowly,
 * with the current status beside it. The status text comes straight from the
 * backend's agentic status events (see useChatController), so it only ever
 * says what the server reports.
 */
import React, { useEffect } from "react";
import { AccessibilityInfo, Image, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { DeenType as T } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";

interface ThinkingIndicatorProps {
  message: string;
}

export default function ThinkingIndicator({ message }: ThinkingIndicatorProps) {
  const t = useDeenTheme();
  const reduceMotion = useReducedMotion();
  const breath = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    breath.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, [breath, reduceMotion]);

  const markStyle = useAnimatedStyle(() => ({
    opacity: 0.45 + breath.value * 0.55,
    transform: [{ scale: 0.92 + breath.value * 0.08 }],
  }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: 0.6 + breath.value * 0.4,
  }));

  // VoiceOver has no live regions: announce each real status update.
  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      accessibilityLiveRegion="polite"
    >
      <Animated.View style={markStyle}>
        <Image
          source={require("@/assets/images/deen-logo-icon.png")}
          style={[styles.mark, { tintColor: t.accent }]}
          resizeMode="contain"
        />
      </Animated.View>
      {/* Fade-in on the wrapper, breathing on the inner view, so the two
          animations don't fight over opacity. */}
      <Animated.View key={message} entering={FadeIn.duration(240)}>
        <Animated.View style={textStyle}>
          <Text style={[styles.text, { color: t.textSecondary }]} numberOfLines={1}>
            {message}
          </Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 6,
  },
  mark: {
    width: 18,
    height: 18,
  },
  text: {
    ...T.meta,
    fontSize: 14,
  },
});
