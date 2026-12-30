/**
 * Thick rounded progress track with an animated fill and a "done/total"
 * count, used by the Hikmah cards. The fill eases to its value on mount and
 * whenever progress changes.
 */

import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

interface ProgressPillProps {
  done: number;
  total: number;
  trackColor: string;
  fillColor: string;
  textColor: string;
  mutedColor: string;
  /** Word after the count, e.g. "lessons". */
  unit?: string;
}

export default function ProgressPill({
  done,
  total,
  trackColor,
  fillColor,
  textColor,
  mutedColor,
  unit,
}: ProgressPillProps) {
  const { t } = useTranslation();
  const percent = total > 0 ? Math.min(100, (done / total) * 100) : 0;
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withTiming(percent, { duration: 800 });
  }, [percent, progress]);

  // A small minimum keeps the empty state legible as a bar, not a gap.
  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.max(progress.value, 6)}%`,
  }));

  return (
    <View
      style={[styles.track, { backgroundColor: trackColor }]}
      accessibilityRole="progressbar"
      accessibilityLabel={t("hikmah.progressLabel", { done, total, unit: unit ?? "" })}
      accessibilityValue={{ min: 0, max: total, now: done }}
    >
      <View style={styles.fillArea} pointerEvents="none">
        <Animated.View style={[styles.fill, { backgroundColor: fillColor }, fillStyle]} />
      </View>
      <Text style={[styles.count, { color: textColor }]}>
        {done}
        <Text style={{ color: mutedColor }}>
          /{total}
          {unit ? ` ${unit}` : ""}
        </Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 34,
    borderRadius: 17,
    padding: 4,
    justifyContent: "center",
    overflow: "hidden",
  },
  fillArea: { ...StyleSheet.absoluteFillObject, margin: 4 },
  fill: { height: "100%", borderRadius: 13 },
  count: {
    alignSelf: "flex-end",
    marginRight: 10,
    fontSize: 13.5,
    fontWeight: "600",
    letterSpacing: -0.1,
  },
});
