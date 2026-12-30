/**
 * Library home for Reference Lookup (mobile), shown before any search.
 *
 * Layout follows the Reference_Lookup_Home design: a mini library (Saved
 * Books + Browse Categories), then "Pick up where you left off" and
 * "Recent searches" from the on-device search history.
 */
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";

import DirectionalIcon from "@/components/ui/DirectionalIcon";
import PressableScale from "@/components/ui/PressableScale";
import { DeenRadii as R, DeenType as T, type DeenTheme } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import type { ReferenceSearchEntry } from "@/utils/referenceHistory";
import { startTextAlign } from "@/utils/textAlign";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

interface Category {
  key: string;
  icon: IconName;
}

const CATEGORIES: Category[] = [
  { key: "hadith", icon: "book-outline" },
  { key: "tafsir", icon: "reader-outline" },
  { key: "fiqh", icon: "scale-outline" },
  { key: "seerah", icon: "person-outline" },
  { key: "aqeedah", icon: "star-outline" },
  { key: "history", icon: "time-outline" },
];

interface ReferencesHomeProps {
  history: ReferenceSearchEntry[];
  onSearch: (query: string) => void;
  onClearHistory: () => void;
}

function timeAgo(t: (k: string, o?: any) => string, ts: number) {
  const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (mins < 1) return t("library.justNow");
  if (mins < 60) return t("library.minutesAgo", { count: mins });
  const hours = Math.round(mins / 60);
  if (hours < 24) return t("library.hoursAgo", { count: hours });
  return t("library.daysAgo", { count: Math.round(hours / 24) });
}

export default function ReferencesHome({
  history,
  onSearch,
  onClearHistory,
}: ReferencesHomeProps) {
  const { t } = useTranslation();
  const theme = useDeenTheme();
  const { isRTL } = useLanguagePreference();
  const textAlign = startTextAlign(isRTL);
  const styles = useMemo(() => makeStyles(theme, textAlign), [theme, textAlign]);
  const last = history[0];
  
  return (
    <View style={styles.root}>
      <Text style={styles.sectionTitle} accessibilityRole="header">{t("library.browseCategories")}</Text>
      <View style={styles.grid}>
        {CATEGORIES.map((c) => (
          <PressableScale
            key={c.key}
            accessibilityRole="button"
            accessibilityLabel={`${t(`library.categories.${c.key}.title`)}, ${t(`library.categories.${c.key}.subtitle`)}`}
            accessibilityHint={t("library.categoryHint")}
            onPress={() => onSearch(t(`library.categories.${c.key}.query`))}
            scaleTo={0.96}
            style={styles.categoryCard}
          >
            <View style={styles.categoryTile}>
              <Ionicons name={c.icon} size={19} color={theme.accent} />
            </View>
            <View style={styles.categoryText}>
              <Text style={styles.categoryTitle} numberOfLines={2}>
                {t(`library.categories.${c.key}.title`)}
              </Text>
              <Text style={styles.categorySub} numberOfLines={2}>
                {t(`library.categories.${c.key}.subtitle`)}
              </Text>
            </View>
          </PressableScale>
        ))}
      </View>

      {/* ---- Pick up where you left off ---- */}
      <Text style={styles.sectionTitle} accessibilityRole="header">{t("library.pickUp")}</Text>
      {last ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${t("library.pickUp")}: ${last.query}`}
          accessibilityHint={t("references.searchAgainHint")}
          onPress={() => onSearch(last.query)}
          scaleTo={0.97}
          style={styles.resumeCard}
        >
          <View style={styles.resumeIcon}>
            <Ionicons name="reader-outline" size={22} color="#FFFFFF" />
          </View>
          <View style={styles.resumeText}>
            <Text style={styles.resumeQuery} numberOfLines={2}>
              {last.query}
            </Text>
            <Text style={styles.resumeMeta}>
              {last.resultCount != null
                ? `${t("library.referencesFound", { count: last.resultCount })} · `
                : ""}
              {timeAgo(t, last.searchedAt)}
            </Text>
          </View>
          <DirectionalIcon name="chevron-forward" size={20} color="#FFFFFF" />
        </PressableScale>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>{t("library.pickUpEmpty")}</Text>
        </View>
      )}

    </View>
  );
}

function makeStyles(t: DeenTheme, textAlign: "left" | "right") {
  const card = {
    borderRadius: R.card - 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.border,
    backgroundColor: t.surface,
  } as const;
  return StyleSheet.create({
    root: { gap: 12 },
    savedRow: {
      ...card,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    savedIcon: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.accentSoft,
    },
    savedTitle: { ...T.bodyMedium, flex: 1, color: t.text },
    savedBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: R.pill,
      backgroundColor: t.surfaceRaised,
    },
    savedBadgeText: { fontSize: 12, fontWeight: "500", color: t.textMuted },
    note: { ...T.meta, color: t.textSecondary, marginTop: -4, marginLeft: 4 },
    sectionTitle: { ...T.section, fontSize: 17, color: t.heading, marginTop: 14, textAlign },
    sectionTitleInline: { marginTop: 0 },
    sectionHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 14,
    },
    clearText: { ...T.meta, fontWeight: "500", color: t.accent },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
    categoryCard: {
      ...card,
      width: "48.4%",
      flexGrow: 1,
      flexBasis: "45%",
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      height: 64,
    },
    categoryTile: {
      width: 34,
      height: 34,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.accentSoft,
    },
    categoryText: { flex: 1, minWidth: 0 },
    categoryTitle: { ...T.bodyMedium, fontSize: 14.5, color: t.text, textAlign },
    categorySub: { ...T.meta, fontSize: 12.5, lineHeight: 16, color: t.textSecondary, marginTop: 1, textAlign },
    resumeCard: {
      borderRadius: R.card,
      overflow: "hidden",
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 16,
      backgroundColor: t.emeraldTop,
    },
    resumeIcon: {
      width: 38,
      height: 38,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.16)",
    },
    resumeText: { flex: 1, minWidth: 0 },
    resumeQuery: { ...T.cardTitle, fontSize: 16, lineHeight: 21, color: "#F4FAF7", textAlign },
    resumeMeta: { ...T.meta, fontSize: 12.5, color: "rgba(244,250,247,0.9)", marginTop: 3, textAlign },
    emptyCard: { ...card, padding: 16 },
    emptyText: { ...T.meta, fontSize: 14, lineHeight: 19, color: t.textMuted, textAlign },
    recentList: { ...card, overflow: "hidden" },
    recentRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    recentDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.border,
    },
    recentText: { ...T.body, fontSize: 15, flex: 1, color: t.text },
    recentArrow: { transform: [{ rotate: "45deg" }] },
  });
}
