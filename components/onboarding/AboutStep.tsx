/**
 * Onboarding Step 2 — About Deen.
 * Mission statement and a high-level description of what Deen is.
 */

import { ThemedText } from "@/components/themed-text";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import OnboardingStepAction from "./OnboardingStepAction";
import { OnboardingActionProps } from "./onboardingActionProps";

// ---- Types ----

interface AboutStepProps extends OnboardingActionProps {
  accentColor: string;
  textColor: string;
  mutedColor: string;
}

const PILLARS = [
  {
    icon: "chatbubble-ellipses-outline" as const,
    key: "ask",
  },
  {
    icon: "book-outline" as const,
    key: "learn",
  },
  {
    icon: "sparkles-outline" as const,
    key: "personal",
  },
];

// ---- Component ----

export default function AboutStep({
  accentColor,
  textColor,
  mutedColor,
  actionLabel,
  onActionPress,
  actionDisabled = false,
  actionBusy = false,
}: AboutStepProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Animated.View entering={FadeInDown.delay(60).duration(400)}>
        <ThemedText style={[styles.eyebrow, { color: accentColor }]}>
          {t("onboarding.about.eyebrow")}
        </ThemedText>
        <ThemedText style={[styles.title, { color: textColor }]}>
          {t("onboarding.about.title")}
        </ThemedText>
        <ThemedText style={[styles.body, { color: mutedColor }]}>
          {t("onboarding.about.body")}
        </ThemedText>
      </Animated.View>

      <View style={styles.pillars}>
        {PILLARS.map((p, i) => (
          <Animated.View
            key={p.key}
            entering={FadeInDown.delay(160 + i * 80).duration(400)}
            style={styles.pillarRow}
          >
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: `${accentColor}22` },
              ]}
            >
              <Ionicons name={p.icon} size={22} color={accentColor} />
            </View>
            <View style={styles.pillarText}>
              <ThemedText style={[styles.pillarTitle, { color: textColor }]}>
                {t(`onboarding.about.${p.key}Title`)}
              </ThemedText>
              <ThemedText style={[styles.pillarBody, { color: mutedColor }]}>
                {t(`onboarding.about.${p.key}Body`)}
              </ThemedText>
            </View>
          </Animated.View>
        ))}
      </View>

      {actionLabel && onActionPress ? (
        <Animated.View entering={FadeInDown.delay(440).duration(400)}>
          <OnboardingStepAction
            accentColor={accentColor}
            busy={actionBusy}
            disabled={actionDisabled}
            label={actionLabel}
            onPress={onActionPress}
            style={styles.actionWrap}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: "center",
    gap: 32,
  },
  eyebrow: {
    fontSize: 13,
    fontFamily: "Montserrat_600SemiBold",
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  title: {
    fontSize: 28,
    fontFamily: "Montserrat_700Bold",
    lineHeight: 36,
    paddingTop: 4,
    marginBottom: 14,
  },
  body: {
    fontSize: 15,
    fontFamily: "Montserrat_400Regular",
    lineHeight: 24,
  },
  pillars: {
    gap: 20,
  },
  pillarRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  pillarText: {
    flex: 1,
    gap: 4,
  },
  pillarTitle: {
    fontSize: 15,
    fontFamily: "Montserrat_600SemiBold",
  },
  pillarBody: {
    fontSize: 14,
    fontFamily: "Montserrat_400Regular",
    lineHeight: 21,
  },
  actionWrap: {
    alignSelf: "center",
    maxWidth: 260,
  },
});
