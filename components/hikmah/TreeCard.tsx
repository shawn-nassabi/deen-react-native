import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { StyleSheet, Text, View, ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";

import DirectionalIcon from "@/components/ui/DirectionalIcon";
import PressableScale from "@/components/ui/PressableScale";
import ProgressPill from "@/components/ui/ProgressPill";
import { DeenRadii as R, DeenType as T, type DeenTheme } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { useHikmahProgress } from "@/hooks/useHikmahProgress";
import { HikmahTree } from "@/utils/api";
import { startTextAlign } from "@/utils/textAlign";

interface TreeCardProps {
  tree: HikmahTree;
  style?: ViewStyle;
}

/** One Hikmah tree: title, summary, tags, progress and a clear next step. */
export default function TreeCard({ tree, style }: TreeCardProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const theme = useDeenTheme();
  const { isRTL } = useLanguagePreference();
  const styles = useMemo(() => makeStyles(theme, startTextAlign(isRTL)), [theme, isRTL]);
  const { total, completedCount } = useHikmahProgress(tree);

  const started = completedCount > 0;
  const finished = total > 0 && completedCount >= total;
  const action = finished
    ? t("homeScreen.review")
    : started
      ? t("homeScreen.continue")
      : t("hikmah.viewTree");
  const unit = t("homeScreen.lessonUnit", { count: total });

  const handlePress = () => router.push(`/hikmah/${tree.id}`);

  return (
    <PressableScale
      onPress={handlePress}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${tree.title}. ${t("hikmah.progressLabel", { done: completedCount, total, unit })}`}
      accessibilityHint={t("hikmah.openTreeHint")}
      style={[styles.card, style]}
    >
      <View style={styles.header}>
        <View style={styles.icon}>
          <Ionicons name={finished ? "checkmark" : "leaf"} size={18} color={theme.accent} />
        </View>
        <Text style={styles.count}>
          {total} {unit}
        </Text>
      </View>

      <Text style={styles.title}>{tree.title}</Text>
      {tree.summary ? (
        <Text style={styles.summary} numberOfLines={3}>
          {tree.summary}
        </Text>
      ) : null}

      {(tree.tags || []).length > 0 && (
        <View style={styles.tags}>
          {(tree.tags || []).slice(0, 3).map((tag) => (
            <View key={tag} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      )}

      {total > 0 && (
        <View style={styles.progress}>
          <ProgressPill
            done={completedCount}
            total={total}
            unit={unit}
            trackColor={theme.scheme === "dark" ? "rgba(255,255,255,0.06)" : theme.bg}
            fillColor={theme.accent}
            textColor={theme.text}
            mutedColor={theme.textMuted}
          />
        </View>
      )}

      <View style={[styles.action, started && styles.actionPrimary]}>
        <Text style={[styles.actionText, started && styles.actionTextPrimary]}>{action}</Text>
        <DirectionalIcon
          name="arrow-forward"
          size={15}
          color={started ? theme.accentText : theme.text}
        />
      </View>
    </PressableScale>
  );
}

function makeStyles(t: DeenTheme, textAlign: "left" | "right") {
  const dark = t.scheme === "dark";
  return StyleSheet.create({
    card: {
      backgroundColor: t.surface,
      borderRadius: R.card,
      borderWidth: dark ? StyleSheet.hairlineWidth : 0,
      borderColor: t.border,
      padding: 18,
      marginBottom: 16,
      shadowColor: "#1E2A25",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: dark ? 0 : 0.07,
      shadowRadius: 20,
      elevation: dark ? 0 : 3,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    icon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.accentSoft,
    },
    count: { ...T.meta, fontWeight: "500", color: t.textSecondary },
    title: { ...T.cardTitle, textAlign, fontSize: 20, lineHeight: 25, color: t.heading },
    summary: { ...T.body, textAlign, fontSize: 15, lineHeight: 21, color: t.textSecondary, marginTop: 6 },
    tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
    tag: {
      borderRadius: R.pill,
      backgroundColor: t.surfaceRaised,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    tagText: { fontSize: 12, fontWeight: "500", color: t.textSecondary },
    progress: { marginTop: 16 },
    action: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: 46,
      marginTop: 14,
      borderRadius: R.pill,
      backgroundColor: t.surfaceRaised,
    },
    actionPrimary: { backgroundColor: t.accent },
    actionText: { ...T.label, color: t.text },
    actionTextPrimary: { color: t.accentText },
  });
}
