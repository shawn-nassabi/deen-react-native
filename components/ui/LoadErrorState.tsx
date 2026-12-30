/**
 * Full-screen load-failure state with an optional Back button and a Retry
 * button. Shows a friendly, translated message instead of raw HTTP bodies.
 */

import DirectionalIcon from "@/components/ui/DirectionalIcon";
import { ThemedText } from "@/components/themed-text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface LoadErrorStateProps {
  /** The caught error, or null when the data is simply missing. */
  error: unknown;
  onRetry: () => void;
  onBack?: () => void;
}

/** True when the error came from an HTTP response (the server answered). */
function isHttpError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return /^HTTP\b/.test(message);
}

export default function LoadErrorState({
  error,
  onRetry,
  onBack,
}: LoadErrorStateProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  // Fetch rejections without an HTTP status are connectivity problems;
  // everything else (server errors, missing data) gets the generic message.
  const isNetworkError = error instanceof Error && !isHttpError(error);
  const message = isNetworkError
    ? t("errors.networkError")
    : t("errors.loadFailed");

  return (
    <View style={styles.container}>
      {onBack ? (
        <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={t("common.back")}
            style={[
              styles.backButton,
              { backgroundColor: colors.panel, borderColor: colors.border },
            ]}
            activeOpacity={0.8}
          >
            <DirectionalIcon name="arrow-back" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.center}>
        <Ionicons
          name="cloud-offline-outline"
          size={40}
          color={colors.textSecondary}
        />
        <ThemedText type="defaultSemiBold" style={styles.title}>
          {t("errors.loadFailedTitle")}
        </ThemedText>
        <ThemedText style={[styles.message, { color: colors.textSecondary }]}>
          {message}
        </ThemedText>
        <TouchableOpacity
          onPress={onRetry}
          accessibilityRole="button"
          style={[styles.retryButton, { backgroundColor: colors.primary }]}
          activeOpacity={0.85}
        >
          <Ionicons name="refresh" size={16} color="#fff" />
          <ThemedText style={styles.retryText}>{t("common.retry")}</ThemedText>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: 16,
    flexDirection: "row",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 12,
  },
  title: {
    fontSize: 18,
    textAlign: "center",
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
  },
  retryText: {
    color: "#fff",
    fontFamily: "Montserrat_600SemiBold",
  },
});
