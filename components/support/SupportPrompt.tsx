/**
 * Occasional "Support Deen" prompt shown on Home.
 *
 * Shown only when all of these hold, so it stays gentle:
 * - the app has been opened at least MIN_SESSIONS times,
 * - at least COOLDOWN_DAYS have passed since it was last shown,
 * - the person hasn't chosen "Don't show again".
 * Each app launch counts once; the prompt waits a few seconds after Home
 * appears so it never interrupts the first glance.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import PressableScale from "@/components/ui/PressableScale";
import { DeenRadii as R, DeenType as T, type DeenTheme } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";

const KEY = "deen:supportPrompt:v1";
const MIN_SESSIONS = 3;
const COOLDOWN_DAYS = 7;
const SHOW_DELAY_MS = 4000;

interface PromptState {
  sessions: number;
  lastShown: number | null;
  optedOut: boolean;
}

// Counts each app launch once, however often Home mounts.
let countedThisLaunch = false;

async function readState(): Promise<PromptState> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return { sessions: 0, lastShown: null, optedOut: false, ...JSON.parse(raw) };
  } catch (error) {
    console.warn("Support prompt: could not read state", error);
  }
  return { sessions: 0, lastShown: null, optedOut: false };
}

async function writeState(state: PromptState) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Support prompt: could not save state", error);
  }
}

export default function SupportPrompt() {
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useDeenTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const state = await readState();
      if (!countedThisLaunch) {
        countedThisLaunch = true;
        state.sessions += 1;
        await writeState(state);
      }
      const daysSince = state.lastShown
        ? (Date.now() - state.lastShown) / 86400000
        : Infinity;
      if (state.optedOut || state.sessions < MIN_SESSIONS || daysSince < COOLDOWN_DAYS) return;

      timer = setTimeout(async () => {
        setVisible(true);
        await writeState({ ...state, lastShown: Date.now() });
      }, SHOW_DELAY_MS);
    })();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  const close = () => setVisible(false);

  const support = () => {
    setVisible(false);
    router.push("/vision" as never);
  };

  const optOut = async () => {
    setVisible(false);
    const state = await readState();
    await writeState({ ...state, optedOut: true });
  };

  if (!visible) return null;

  return (
    <Modal transparent visible animationType="none" onRequestClose={close} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(220)} style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
        />
        <Animated.View
          entering={FadeInDown.springify().damping(20).stiffness(170)}
          style={[styles.sheet, { marginBottom: insets.bottom + 16 }]}
          accessibilityViewIsModal
        >
          <View style={styles.iconWrap}>
            <Ionicons name="heart" size={24} color={theme.accentText} />
          </View>
          <Text style={styles.title} accessibilityRole="header">
            {t("support.promptTitle")}
          </Text>
          <Text style={styles.body}>
            {t("support.promptBody")}
          </Text>

          <PressableScale
            onPress={support}
            scaleTo={0.97}
            accessibilityRole="button"
            style={styles.primary}
          >
            <Text style={styles.primaryText}>{t("support.title")}</Text>
          </PressableScale>
          <PressableScale
            onPress={close}
            scaleTo={0.97}
            accessibilityRole="button"
            style={styles.secondary}
          >
            <Text style={styles.secondaryText}>{t("support.promptLater")}</Text>
          </PressableScale>
          <Pressable
            onPress={optOut}
            hitSlop={8}
            accessibilityRole="button"
            style={styles.optOut}
          >
            <Text style={styles.optOutText}>{t("support.promptOptOut")}</Text>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

function makeStyles(t: DeenTheme) {
  const dark = t.scheme === "dark";
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: "flex-end",
      paddingHorizontal: 16,
      backgroundColor: "rgba(0,0,0,0.35)",
    },
    sheet: {
      backgroundColor: dark ? t.bgRaised : "#FFFFFF",
      borderRadius: 30,
      padding: 24,
      alignItems: "center",
      width: "100%",
      maxWidth: 520,
      alignSelf: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.2,
      shadowRadius: 30,
      elevation: 12,
    },
    iconWrap: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.accent,
      shadowColor: t.accent,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.4,
      shadowRadius: 14,
      marginBottom: 16,
    },
    title: { ...T.section, fontSize: 22, lineHeight: 28, color: t.heading, textAlign: "center" },
    body: {
      ...T.body,
      fontSize: 15.5,
      lineHeight: 22,
      color: t.textSecondary,
      textAlign: "center",
      marginTop: 8,
    },
    primary: {
      alignSelf: "stretch",
      height: 52,
      borderRadius: R.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.accent,
      marginTop: 20,
    },
    primaryText: { ...T.label, fontSize: 16.5, color: t.accentText },
    secondary: {
      alignSelf: "stretch",
      height: 48,
      borderRadius: R.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.surfaceRaised,
      marginTop: 10,
    },
    secondaryText: { ...T.label, color: t.text },
    optOut: { marginTop: 14, paddingVertical: 4 },
    optOutText: { ...T.meta, color: t.textSecondary, textDecorationLine: "underline" },
  });
}
