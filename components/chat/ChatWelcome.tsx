/**
 * Mobile empty state for Chat, in the Deen visual language: a quiet heading,
 * the language choice, and a few suggested questions as light rows rather
 * than cards. (Web keeps ChatEmptyState.)
 */
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Image, StyleSheet, Text, View } from "react-native";

import DirectionalIcon from "@/components/ui/DirectionalIcon";
import PressableScale from "@/components/ui/PressableScale";
import { DeenRadii as R, DeenType as T } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { startTextAlign } from "@/utils/textAlign";

interface ChatWelcomeProps {
  showSuggestions: boolean;
  onQuestionClick: (question: string) => void;
  showLanguageSelector: boolean;
  selectedLanguageLabel: string;
  onPressLanguageSelector: () => void;
}

export default function ChatWelcome({
  showSuggestions,
  onQuestionClick,
  showLanguageSelector,
  selectedLanguageLabel,
  onPressLanguageSelector,
}: ChatWelcomeProps) {
  const { t } = useTranslation();
  const theme = useDeenTheme();
  const { isRTL } = useLanguagePreference();
  const styles = useMemo(() => makeStyles(theme, startTextAlign(isRTL)), [theme, isRTL]);

  // A different trio of the translated starter questions on each visit.
  const questions = useMemo(() => {
    const pool = t("chat.suggestedQuestions", { returnObjects: true });
    if (!Array.isArray(pool)) return [];
    return [...(pool as string[])].sort(() => Math.random() - 0.5).slice(0, 3);
  }, [t]);

  return (
    <View style={styles.root}>
      <Image
        source={require("@/assets/images/deen-logo-icon.png")}
        style={[styles.mark, { tintColor: theme.logo }]}
        resizeMode="contain"
      />
      <Text style={styles.title} accessibilityRole="header">
        {t("chatWelcome.title")}
      </Text>
      <Text style={styles.subtitle}>
        {t("chatWelcome.subtitle")}
      </Text>

      {showLanguageSelector && (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t("chatWelcome.languageLabel", { language: selectedLanguageLabel })}
          accessibilityHint={t("chatWelcome.languageHint")}
          onPress={onPressLanguageSelector}
          scaleTo={0.96}
          style={styles.language}
        >
          <Ionicons name="language-outline" size={15} color={theme.textSecondary} />
          <Text style={styles.languageText}>{selectedLanguageLabel}</Text>
          <Ionicons name="chevron-down" size={13} color={theme.textMuted} />
        </PressableScale>
      )}

      {showSuggestions && questions.length > 0 && (
        <View style={styles.list}>
          {questions.map((q, i) => (
            <PressableScale
              key={q}
              accessibilityRole="button"
              accessibilityLabel={q}
              accessibilityHint={t("chatWelcome.questionHint")}
              onPress={() => onQuestionClick(q)}
              scaleTo={0.98}
              style={[styles.row, i > 0 && styles.rowDivider]}
            >
              <Text style={styles.rowText} numberOfLines={2}>
                {q}
              </Text>
              <DirectionalIcon name="arrow-up-outline" size={15} color={theme.textMuted} style={styles.rowArrow} />
            </PressableScale>
          ))}
        </View>
      )}
    </View>
  );
}

function makeStyles(t: ReturnType<typeof useDeenTheme>, textAlign: "left" | "right") {
  return StyleSheet.create({
    root: {
      paddingHorizontal: 24,
      paddingTop: 28,
      alignItems: "center",
    },
    mark: { width: 34, height: 34, marginBottom: 18, opacity: 0.95 },
    title: { ...T.display, fontSize: 26, lineHeight: 31, color: t.heading, textAlign: "center" },
    subtitle: {
      ...T.body,
      fontSize: 15,
      color: t.textSecondary,
      textAlign: "center",
      marginTop: 8,
      maxWidth: 300,
    },
    language: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 18,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: R.pill,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.border,
      backgroundColor: t.surfaceRaised,
    },
    languageText: { ...T.meta, fontWeight: "500", color: t.text },
    list: {
      alignSelf: "stretch",
      marginTop: 28,
      borderRadius: R.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.border,
      backgroundColor: t.surface,
      overflow: "hidden",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    rowDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.border,
    },
    rowText: { ...T.body, fontSize: 15, flex: 1, color: t.text, textAlign },
    rowArrow: { transform: [{ rotate: "45deg" }] },
  });
}
