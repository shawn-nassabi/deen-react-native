/**
 * "Continue with Google / Apple" buttons for the login and signup screens.
 *
 * UI only. The sign-in logic is not wired up yet: pass onGooglePress /
 * onApplePress (e.g. Supabase signInWithIdToken) to connect them. Until then
 * the buttons show a "coming soon" notice.
 *
 * Apple is shown on iOS only. App Store guideline 4.8 requires Sign in with
 * Apple whenever Google sign-in is offered on iOS.
 */
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

interface SocialSignInButtonsProps {
  onGooglePress?: () => void;
  onApplePress?: () => void;
  busyProvider?: "google" | "apple" | null;
  disabled?: boolean;
}

export default function SocialSignInButtons({
  onGooglePress,
  onApplePress,
  busyProvider = null,
  disabled = false,
}: SocialSignInButtonsProps) {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const isDark = colorScheme === "dark";
  const showApple = Platform.OS === "ios";

  const comingSoon = () =>
    Alert.alert(t("auth.socialComingSoonTitle"), t("auth.socialComingSoonBody"));

  // Apple's guidelines: black button on light backgrounds, white on dark.
  const appleBg = isDark ? "#fff" : "#000";
  const appleFg = isDark ? "#000" : "#fff";
  const isDisabled = disabled || busyProvider !== null;

  return (
    <View style={styles.container}>
      <View style={styles.dividerRow}>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        <ThemedText style={[styles.dividerText, { color: colors.muted }]}>
          {t("auth.orContinueWith")}
        </ThemedText>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
      </View>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t("auth.continueWithGoogle")}
        activeOpacity={0.85}
        disabled={isDisabled}
        onPress={onGooglePress ?? comingSoon}
        style={[
          styles.button,
          {
            backgroundColor: colors.panel,
            borderColor: colors.border,
            opacity: isDisabled && busyProvider !== "google" ? 0.6 : 1,
          },
        ]}
      >
        {busyProvider === "google" ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <>
            <Ionicons name="logo-google" size={18} color={colors.text} />
            <ThemedText style={[styles.buttonText, { color: colors.text }]}>
              {t("auth.continueWithGoogle")}
            </ThemedText>
          </>
        )}
      </TouchableOpacity>

      {showApple ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={t("auth.continueWithApple")}
          activeOpacity={0.85}
          disabled={isDisabled}
          onPress={onApplePress ?? comingSoon}
          style={[
            styles.button,
            {
              backgroundColor: appleBg,
              borderColor: appleBg,
              opacity: isDisabled && busyProvider !== "apple" ? 0.6 : 1,
            },
          ]}
        >
          {busyProvider === "apple" ? (
            <ActivityIndicator color={appleFg} />
          ) : (
            <>
              <Ionicons name="logo-apple" size={20} color={appleFg} />
              <ThemedText style={[styles.buttonText, { color: appleFg }]}>
                {t("auth.continueWithApple")}
              </ThemedText>
            </>
          )}
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 20,
    gap: 12,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 4,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  dividerText: {
    fontSize: 13,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    minHeight: 50,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
  },
});
