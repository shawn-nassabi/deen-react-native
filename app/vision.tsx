/**
 * Support Deen: why giving matters in Islam (with sources), what Deen is,
 * and a simple one-time / monthly donation choice that opens Stripe.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { Linking, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import PressableScale from "@/components/ui/PressableScale";
import { DeenRadii as R, DeenType as T, type DeenTheme } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { EXTERNAL_URLS } from "@/utils/constants";

type Frequency = "once" | "monthly";



export default function VisionScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useDeenTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();

  const [frequency, setFrequency] = useState<Frequency>("once");
  const monthlyReady = EXTERNAL_URLS.DONATE_MONTHLY.length > 0;
  const canDonate = frequency === "once" || monthlyReady;

  const handleDonate = async () => {
    if (!canDonate) return;
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    const url = frequency === "monthly" ? EXTERNAL_URLS.DONATE_MONTHLY : EXTERNAL_URLS.DONATE;
    try {
      await Linking.openURL(url);
    } catch {
      // Opening the browser failed; nothing else to do.
    }
  };


  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 64, paddingBottom: insets.bottom + 40 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <Animated.View entering={FadeInDown.duration(450)} style={styles.hero}>
          <View style={styles.badge}>
            <Ionicons name="shield-checkmark" size={13} color={theme.accent} />
            <Text style={styles.badgeText}>{t("vision.badge")}</Text>
          </View>
          <Text style={styles.title} accessibilityRole="header">
            Support Deen
          </Text>
          <Text style={styles.subtitle}>Keep authentic Islamic knowledge free for everyone.</Text>
        </Animated.View>

        {/* Donate */}
        <Animated.View entering={FadeInDown.delay(60).duration(450)} style={styles.donateCard}>
          <View style={styles.segmentFirst} accessibilityRole="radiogroup">
            {(["once", "monthly"] as const).map((f) => {
              const active = frequency === f;
              return (
                <PressableScale
                  key={f}
                  onPress={() => setFrequency(f)}
                  scaleTo={0.97}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={f === "once" ? "One-time donation" : "Monthly donation"}
                  style={styles.segmentItem}
                >
                  {active && (
                    <Animated.View
                      layout={LinearTransition.springify().damping(20)}
                      style={styles.segmentThumb}
                    />
                  )}
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {f === "once" ? "One-time" : "Monthly"}
                  </Text>
                </PressableScale>
              );
            })}
          </View>

          <Animated.Text key={frequency} entering={FadeIn.duration(200)} style={styles.frequencyNote}>
            {frequency === "once"
              ? "Choose your amount on the next screen."
              : monthlyReady
                ? "Give every month. Cancel anytime."
                : "Monthly giving is coming soon."}
          </Animated.Text>

          <PressableScale
            onPress={handleDonate}
            disabled={!canDonate}
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityLabel={frequency === "monthly" ? "Donate monthly" : "Donate once"}
            accessibilityHint="Opens the secure Stripe donation page"
            accessibilityState={{ disabled: !canDonate }}
            style={[styles.donateButton, !canDonate && styles.donateButtonDisabled]}
          >
            <Ionicons name="heart" size={18} color={canDonate ? theme.accentText : theme.textSecondary} />
            <Text style={[styles.donateButtonText, !canDonate && styles.donateButtonTextDisabled]}>
              {frequency === "monthly" ? "Donate monthly" : "Donate once"}
            </Text>
          </PressableScale>

          <View style={styles.secureRow}>
            <Ionicons name="lock-closed" size={12} color={theme.textSecondary} />
            <Text style={styles.secureText}>Secure payment by Stripe · Tax-deductible</Text>
          </View>
        </Animated.View>
        {/* Sadaqah jariyah, in brief */}
        <Animated.View entering={FadeInDown.delay(120).duration(450)}>
          <LinearGradient
            colors={[theme.emeraldTop, theme.emeraldBottom]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.jariyah}
          >
            <Text style={styles.jariyahHeading}>A sadaqah jariyah</Text>
            <Text style={styles.jariyahQuote}>
              “When a person dies, their deeds end except for three: a continuing charity, beneficial
              knowledge, or a righteous child who prays for them.”
            </Text>
            <Text style={styles.jariyahSource}>Sahih Muslim 1631</Text>
          </LinearGradient>
        </Animated.View>
      </ScrollView>

      {/* Close */}
      <PressableScale
        onPress={() => router.back()}
        scaleTo={0.9}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Close"
        style={[styles.close, { top: insets.top + 10 }]}
      >
        <Ionicons name="close" size={20} color={theme.text} />
      </PressableScale>
    </View>
  );
}

function makeStyles(t: DeenTheme) {
  const dark = t.scheme === "dark";
  const onGreen = "#F4FAF7";
  const card = {
    backgroundColor: t.surface,
    borderRadius: R.card,
    borderWidth: dark ? StyleSheet.hairlineWidth : 0,
    borderColor: t.border,
    shadowColor: "#1E2A25",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: dark ? 0 : 0.06,
    shadowRadius: 20,
  } as const;

  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    content: {
      paddingHorizontal: 20,
      gap: 22,
      width: "100%",
      maxWidth: 560,
      alignSelf: "center",
    },
    close: {
      position: "absolute",
      left: 16,
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: dark ? t.surfaceRaised : "#FFFFFF",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: dark ? 0 : 0.1,
      shadowRadius: 8,
    },

    hero: { alignItems: "center" },
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: R.pill,
      backgroundColor: t.accentSoft,
      marginBottom: 14,
    },
    badgeText: { fontSize: 12.5, fontWeight: "600", color: t.accent },
    title: {
      fontSize: 38,
      lineHeight: 42,
      fontWeight: "700",
      letterSpacing: -1.2,
      color: t.heading,
      textAlign: "center",
    },
    subtitle: { ...T.body, color: t.textSecondary, textAlign: "center", marginTop: 8 },

    jariyah: { borderRadius: R.card, padding: 22 },
    jariyahHeading: { ...T.display, fontSize: 25, lineHeight: 30, color: onGreen, marginTop: 6 },
    jariyahQuote: {
      fontSize: 16.5,
      lineHeight: 25,
      fontStyle: "italic",
      color: onGreen,
      marginTop: 14,
      paddingLeft: 12,
      borderLeftWidth: 2,
      borderLeftColor: "rgba(244,250,247,0.5)",
    },
    jariyahSource: { fontSize: 13, fontWeight: "600", color: "rgba(244,250,247,0.86)", marginTop: 8, paddingLeft: 14 },


    donateCard: { ...card, padding: 20 },
    segmentFirst: {
      flexDirection: "row",
      padding: 4,
      borderRadius: R.pill,
      backgroundColor: dark ? "rgba(255,255,255,0.06)" : t.bg,
    },
    segmentItem: {
      flex: 1,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: R.pill,
    },
    segmentThumb: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: R.pill,
      backgroundColor: dark ? t.surfaceRaised : "#FFFFFF",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: dark ? 0 : 0.1,
      shadowRadius: 6,
    },
    segmentText: { ...T.label, color: t.textSecondary },
    segmentTextActive: { color: t.text },
    frequencyNote: { ...T.meta, fontSize: 14, lineHeight: 20, color: t.textSecondary, marginTop: 12 },
    donateButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 54,
      marginTop: 16,
      borderRadius: R.pill,
      backgroundColor: t.accent,
      shadowColor: t.accent,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.35,
      shadowRadius: 14,
    },
    donateButtonDisabled: { backgroundColor: t.surfaceRaised, shadowOpacity: 0 },
    donateButtonText: { ...T.label, fontSize: 17, color: t.accentText },
    donateButtonTextDisabled: { color: t.textSecondary },
    secureRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      marginTop: 12,
    },
    secureText: { fontSize: 12.5, color: t.textSecondary },
  });
}
