/**
 * Library home for Reference Lookup (mobile), shown before any search.
 *
 * Layout follows the Reference_Lookup_Home design: a mini library (Saved
 * Books + Browse Categories), then "Pick up where you left off" and
 * "Recent searches" from the on-device search history.
 */
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import PressableScale from "@/components/ui/PressableScale";
import { DeenRadii as R, DeenType as T, type DeenTheme } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import type { ReferenceSearchEntry } from "@/utils/referenceHistory";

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
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const C = { green: theme.accent, muted: theme.textMuted };
  const [savedNote, setSavedNote] = useState(false);
  const last = history[0];
  const recent = history.slice(last ? 1 : 0, 6);

  return (
    <View style={styles.root}>
      {/* ---- Mini library ---- */}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t("library.savedBooks")}
        onPress={() => setSavedNote((v) => !v)}
        scaleTo={0.97}
        style={styles.savedRow}
      >
        <View style={styles.savedIcon}>
          <Ionicons name="bookmark-outline" size={22} color={C.green} />
        </View>
        <Text style={styles.savedTitle}>{t("library.savedBooks")}</Text>
        <View style={styles.savedBadge}>
          <Text style={styles.savedBadgeText}>{t("library.booksCount", { count: 0 })}</Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={C.muted} />
      </PressableScale>
      {savedNote ? (
        <Animated.Text entering={FadeIn.duration(160)} style={styles.note}>
          {t("library.savedBooksSoon")}
        </Animated.Text>
      ) : null}

      <Text style={styles.sectionTitle}>{t("library.browseCategories")}</Text>
      <View style={styles.grid}>
        {CATEGORIES.map((c) => (
          <PressableScale
            key={c.key}
            accessibilityRole="button"
            accessibilityLabel={t(`library.categories.${c.key}.title`)}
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
      <Text style={styles.sectionTitle}>{t("library.pickUp")}</Text>
      {last ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={`${t("library.pickUp")}: ${last.query}`}
          onPress={() => onSearch(last.query)}
          scaleTo={0.97}
          style={styles.resumeCard}
        >
          <View style={styles.resumeIcon}>
            <Ionicons name="reader-outline" size={22} color={C.green} />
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
          <Ionicons name="chevron-forward" size={20} color={C.muted} />
        </PressableScale>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>{t("library.pickUpEmpty")}</Text>
        </View>
      )}

      {/* ---- Recent searches ---- */}
      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionTitle, styles.sectionTitleInline]}>
          {t("library.recentSearches")}
        </Text>
        {history.length > 0 ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={onClearHistory}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.clearText}>{t("library.clear")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {recent.length > 0 ? (
        <View style={styles.recentList}>
          {recent.map((entry, i) => (
            <PressableScale
              key={`${entry.query}-${entry.searchedAt}`}
              accessibilityRole="button"
              accessibilityLabel={entry.query}
              onPress={() => onSearch(entry.query)}
              scaleTo={0.98}
              style={[styles.recentRow, i > 0 && styles.recentDivider]}
            >
              <Ionicons name="time-outline" size={18} color={C.muted} />
              <Text style={styles.recentText} numberOfLines={1}>
                {entry.query}
              </Text>
              <Ionicons name="arrow-up-outline" size={16} color={C.muted} style={styles.recentArrow} />
            </PressableScale>
          ))}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>{t("library.recentEmpty")}</Text>
        </View>
      )}
    </View>
  );
}

function makeStyles(t: DeenTheme) {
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
    sectionTitle: { ...T.section, fontSize: 17, color: t.heading, marginTop: 14 },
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
    categoryTitle: { ...T.bodyMedium, fontSize: 14.5, color: t.text },
    categorySub: { ...T.meta, fontSize: 12, lineHeight: 15, color: t.textMuted, marginTop: 1 },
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
      backgroundColor: "rgba(255,255,255,0.08)",
    },
    resumeText: { flex: 1, minWidth: 0 },
    resumeQuery: { ...T.cardTitle, fontSize: 16, lineHeight: 21, color: "#F4FAF7" },
    resumeMeta: { ...T.meta, fontSize: 12.5, color: "rgba(244,250,247,0.65)", marginTop: 3 },
    emptyCard: { ...card, padding: 16 },
    emptyText: { ...T.meta, fontSize: 14, lineHeight: 19, color: t.textMuted },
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
