/**
 * Onboarding Step 8 — AI usage & data disclosure.
 * Apple App Store requirement: explicit AI data-usage notice.
 * Hard-block: user MUST check the consent box to proceed.
 */

import { ThemedText } from "@/components/themed-text";
import { EXTERNAL_URLS } from "@/utils/constants";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { useTranslation } from "react-i18next";
import {
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import CheckboxRow from "./CheckboxRow";

// ---- Types ----

interface AiUsageStepProps {
  aiAccepted: boolean;
  onAiToggle: () => void;
  accentColor: string;
  textColor: string;
  mutedColor: string;
  panelColor: string;
  borderColor: string;
}

const SECTIONS = [
  {
    icon: "cloud-outline" as const,
    key: "provider",
  },
  {
    icon: "send-outline" as const,
    key: "sent",
  },
  {
    icon: "time-outline" as const,
    key: "when",
  },
  {
    icon: "server-outline" as const,
    key: "stored",
  },
  {
    icon: "person-outline" as const,
    key: "control",
  },
];

// ---- Component ----

export default function AiUsageStep({
  aiAccepted,
  onAiToggle,
  accentColor,
  textColor,
  mutedColor,
  panelColor,
  borderColor,
}: AiUsageStepProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <Animated.View entering={FadeInDown.delay(60).duration(400)}>
          <View style={styles.headerRow}>
            <View
              style={[
                styles.iconBadge,
                { backgroundColor: `${accentColor}22` },
              ]}
            >
              <Ionicons
                name="shield-checkmark-outline"
                size={28}
                color={accentColor}
              />
            </View>
            <View style={styles.headerText}>
              <ThemedText style={[styles.eyebrow, { color: accentColor }]}>
                {t("onboarding.ai.eyebrow")}
              </ThemedText>
              <ThemedText style={[styles.title, { color: textColor }]}>
                {t("onboarding.ai.title")}
              </ThemedText>
            </View>
          </View>
          <ThemedText style={[styles.intro, { color: mutedColor }]}>
            {t("onboarding.ai.intro")}
          </ThemedText>
        </Animated.View>

        {/* Sections */}
        {SECTIONS.map((s, i) => (
          <Animated.View
            key={s.key}
            entering={FadeInDown.delay(120 + i * 70).duration(400)}
            style={[styles.card, { backgroundColor: panelColor, borderColor }]}
          >
            <View style={styles.cardHeader}>
              <Ionicons name={s.icon} size={18} color={accentColor} />
              <ThemedText style={[styles.cardTitle, { color: textColor }]}>
                {t(`onboarding.ai.${s.key}Title`)}
              </ThemedText>
            </View>
            <ThemedText style={[styles.cardBody, { color: mutedColor }]}>
              {t(`onboarding.ai.${s.key}Body`)}
            </ThemedText>
          </Animated.View>
        ))}

        {/* External links */}
        <Animated.View
          entering={FadeInDown.delay(500).duration(400)}
          style={styles.links}
        >
          <TouchableOpacity
            style={styles.linkRow}
            onPress={() => Linking.openURL(EXTERNAL_URLS.PRIVACY_POLICY)}
          >
            <Ionicons name="open-outline" size={14} color={accentColor} />
            <ThemedText style={[styles.linkText, { color: accentColor }]}>
              {t("onboarding.ai.privacyLink")}
            </ThemedText>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.linkRow}
            onPress={() => Linking.openURL(EXTERNAL_URLS.ANTHROPIC_PRIVACY)}
          >
            <Ionicons name="open-outline" size={14} color={accentColor} />
            <ThemedText style={[styles.linkText, { color: accentColor }]}>
              {t("onboarding.ai.anthropicLink")}
            </ThemedText>
          </TouchableOpacity>
        </Animated.View>

        {/* Consent checkbox */}
        <Animated.View
          entering={FadeInDown.delay(560).duration(400)}
          style={[
            styles.consentBox,
            { backgroundColor: panelColor, borderColor },
          ]}
        >
          <CheckboxRow
            checked={aiAccepted}
            onToggle={onAiToggle}
            label={t("onboarding.ai.consent")}
            color={textColor}
            accentColor={accentColor}
          />
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scroll: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    gap: 16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 12,
  },
  iconBadge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    marginTop: 4,
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    fontSize: 11,
    fontFamily: "Montserrat_600SemiBold",
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  title: {
    fontSize: 22,
    fontFamily: "Montserrat_700Bold",
    lineHeight: 30,
    paddingTop: 2,
  },
  intro: {
    fontSize: 14,
    fontFamily: "Montserrat_400Regular",
    lineHeight: 22,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    fontSize: 14,
    fontFamily: "Montserrat_600SemiBold",
    flex: 1,
  },
  cardBody: {
    fontSize: 13,
    fontFamily: "Montserrat_400Regular",
    lineHeight: 21,
  },
  links: {
    gap: 10,
  },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  linkText: {
    fontSize: 13,
    fontFamily: "Montserrat_500Medium",
    textDecorationLine: "underline",
  },
  consentBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 8,
  },
});
