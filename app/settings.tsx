import React from "react";
import { StyleSheet, ScrollView, TouchableOpacity, View, Alert, ActivityIndicator, Linking } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { useThemePreference } from "@/hooks/use-theme-preference";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { useAuth } from "@/hooks/useAuth";
import { ThemedView } from "@/components/themed-view";
import { ThemedText } from "@/components/themed-text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { deleteAccount } from "@/utils/api";
import { EXTERNAL_URLS } from "@/utils/constants";
import { LANGUAGES, getLanguageConfig } from "@/utils/languageConfig";
import { startTextAlign } from "@/utils/textAlign";

export default function SettingsScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { themePreference, setThemePreference } = useThemePreference();
  const { user, signOut } = useAuth();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const insets = useSafeAreaInsets();
  const [authError, setAuthError] = React.useState<string | null>(null);
  const [authBusy, setAuthBusy] = React.useState(false);
  const [deleteLoading, setDeleteLoading] = React.useState(false);
  const { languageCode, isRTL, setLanguage } = useLanguagePreference();
  const [isLangOpen, setIsLangOpen] = React.useState(false);
  const currentLang = getLanguageConfig(languageCode);
  const textAlign = startTextAlign(isRTL);

  const themeOptions = [
    {
      value: "system" as const,
      label: t("settings.themeSystem"),
      description: t("settings.themeSystemDescription"),
    },
    {
      value: "light" as const,
      label: t("settings.themeLight"),
      description: t("settings.themeLightDescription"),
    },
    {
      value: "dark" as const,
      label: t("settings.themeDark"),
      description: t("settings.themeDarkDescription"),
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
        <ThemedText type="title" style={styles.headerTitle}>
          {t("settings.title")}
        </ThemedText>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[
            styles.closeButton,
            { backgroundColor: colors.panel, borderColor: colors.border },
          ]}
          activeOpacity={0.7}
          hitSlop={8}
        >
          <Ionicons name="close" size={20} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
      >
        <ThemedView style={styles.section}>
          <ThemedText type="subtitle" style={[styles.sectionTitle, { textAlign }]}>
            {t("settings.language")}
          </ThemedText>
          <ThemedText
            style={[styles.sectionDescription, { color: colors.textSecondary, textAlign }]}
          >
            {t("settings.languageDescription")}
          </ThemedText>

          <View
            style={[
              styles.infoCard,
              { backgroundColor: colors.panel, borderColor: colors.border, padding: 0 },
            ]}
          >
            <TouchableOpacity
              style={styles.legalRow}
              onPress={() => setIsLangOpen((prev) => !prev)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityState={{ expanded: isLangOpen }}
            >
              <View style={styles.infoRow}>
                <Ionicons
                  name="language-outline"
                  size={18}
                  color={colors.muted}
                  style={styles.infoIcon}
                />
                <ThemedText style={styles.legalRowLabel}>
                  {t("settings.language")}
                </ThemedText>
              </View>
              <View style={styles.infoRow}>
                <ThemedText
                  style={[styles.langCurrentValue, { color: colors.textSecondary }]}
                >
                  {currentLang.nativeName}
                </ThemedText>
                <Ionicons
                  name={isLangOpen ? "chevron-up" : "chevron-down"}
                  size={16}
                  color={colors.muted}
                />
              </View>
            </TouchableOpacity>

            {isLangOpen
              ? LANGUAGES.map((lang) => {
                  const selected = languageCode === lang.code;
                  return (
                    <React.Fragment key={lang.code}>
                      <View style={[styles.legalDivider, { borderTopColor: colors.border }]} />
                      <TouchableOpacity
                        style={[
                          styles.legalRow,
                          selected && { backgroundColor: colors.primary + "18" },
                        ]}
                        onPress={() => {
                          setIsLangOpen(false);
                          if (!selected) setLanguage(lang.code);
                        }}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                      >
                        <View style={styles.optionContent}>
                          <ThemedText
                            type="defaultSemiBold"
                            style={[styles.langOptionNative, { textAlign }]}
                          >
                            {lang.nativeName}
                          </ThemedText>
                          <ThemedText
                            style={[
                              styles.optionDescription,
                              { color: colors.textSecondary, textAlign },
                            ]}
                          >
                            {lang.name}
                          </ThemedText>
                        </View>
                        {selected ? (
                          <Ionicons name="checkmark" size={18} color={colors.primary} />
                        ) : null}
                      </TouchableOpacity>
                    </React.Fragment>
                  );
                })
              : null}
          </View>

          <ThemedText
            style={[
              styles.langRestartNote,
              { color: colors.textSecondary, textAlign },
            ]}
          >
            {t("settings.languageRestartNote")}
          </ThemedText>
        </ThemedView>

        <ThemedView style={styles.section}>
          <ThemedText type="subtitle" style={[styles.sectionTitle, { textAlign }]}>
            {t("settings.appearance")}
          </ThemedText>
          <ThemedText
            style={[styles.sectionDescription, { color: colors.textSecondary, textAlign }]}
          >
            {t("settings.appearanceDescription")}
          </ThemedText>

          <View style={styles.optionsContainer}>
            {themeOptions.map((option) => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.option,
                  {
                    backgroundColor: colors.panel,
                    borderColor:
                      themePreference === option.value
                        ? colors.primary
                        : colors.border,
                    borderWidth: themePreference === option.value ? 2 : 1,
                  },
                ]}
                onPress={() => setThemePreference(option.value)}
                activeOpacity={0.7}
              >
                <View style={styles.optionContent}>
                  <ThemedText type="defaultSemiBold" style={[styles.optionLabel, { textAlign }]}>
                    {option.label}
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.optionDescription,
                      { color: colors.textSecondary, textAlign },
                    ]}
                  >
                    {option.description}
                  </ThemedText>
                </View>
                {themePreference === option.value && (
                  <View
                    style={[
                      styles.checkmark,
                      { backgroundColor: colors.primary },
                    ]}
                  >
                    <ThemedText style={styles.checkmarkText}>✓</ThemedText>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </ThemedView>

        <ThemedView style={styles.section}>
          <ThemedText type="subtitle" style={[styles.sectionTitle, { textAlign }]}>
            {t("settings.account")}
          </ThemedText>
          <ThemedText
            style={[styles.sectionDescription, { color: colors.textSecondary, textAlign }]}
          >
            {t("settings.accountDescription")}
          </ThemedText>

          <View
            style={[
              styles.infoCard,
              { backgroundColor: colors.panel, borderColor: colors.border, gap: 10 },
            ]}
          >
            {user?.displayName ? (
              <View style={styles.infoRow}>
                <Ionicons
                  name="person-outline"
                  size={16}
                  color={colors.muted}
                  style={styles.infoIcon}
                />
                <ThemedText
                  style={[styles.infoText, { color: colors.text }]}
                >
                  {user.displayName}
                </ThemedText>
              </View>
            ) : null}

            {user?.email ? (
              <View style={styles.infoRow}>
                <Ionicons
                  name="mail-outline"
                  size={16}
                  color={colors.muted}
                  style={styles.infoIcon}
                />
                <ThemedText
                  style={[styles.infoText, { color: colors.textSecondary }]}
                >
                  {user.email}
                </ThemedText>
              </View>
            ) : null}

            {authError ? (
              <ThemedText style={[styles.versionText, { color: "#ef4444", textAlign }]}>
                {t("settings.errorLabel")} {authError}
              </ThemedText>
            ) : null}
          </View>

          <View style={{ gap: 12, marginTop: 12 }}>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.primary,
                  opacity: authBusy ? 0.6 : 1,
                },
              ]}
              onPress={async () => {
                if (authBusy) return;
                setAuthError(null);
                setAuthBusy(true);
                try {
                  await signOut();
                } catch (e: any) {
                  setAuthError(e?.message || String(e));
                } finally {
                  setAuthBusy(false);
                }
              }}
              activeOpacity={0.8}
              disabled={authBusy}
            >
              <ThemedText style={styles.primaryButtonText}>{t("settings.signOut")}</ThemedText>
            </TouchableOpacity>

            {/* Danger zone separator */}
            <View
              style={[styles.dangerSeparator, { borderTopColor: colors.border }]}
            />

            {/* Delete Account button (D-10) */}
            <TouchableOpacity
              style={[
                styles.primaryButton,
                {
                  backgroundColor: "#e53935",
                  opacity: deleteLoading ? 0.6 : 1,
                },
              ]}
              onPress={() => {
                if (deleteLoading) return;
                // Alert confirmation before irreversible action (D-11)
                Alert.alert(
                  t("settings.deleteAccountTitle"),
                  t("settings.deleteAccountMessage"),
                  [
                    { text: t("common.cancel"), style: "cancel" },
                    {
                      text: t("settings.deleteAccountConfirm"),
                      style: "destructive",
                      onPress: async () => {
                        setDeleteLoading(true);
                        try {
                          await deleteAccount();
                          // On success: sign out — auth guard redirects to /login (D-12)
                          await signOut();
                        } catch (e: any) {
                          // Stay on settings screen so user can retry (D-13)
                          Alert.alert(
                            t("common.error"),
                            e?.message || t("settings.deleteAccountError")
                          );
                        } finally {
                          setDeleteLoading(false);
                        }
                      },
                    },
                  ]
                );
              }}
              activeOpacity={0.8}
              disabled={deleteLoading}
            >
              {deleteLoading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <ThemedText style={styles.primaryButtonText}>{t("settings.deleteAccount")}</ThemedText>
              )}
            </TouchableOpacity>
          </View>
        </ThemedView>

        <ThemedView style={styles.section}>
          <ThemedText type="subtitle" style={[styles.sectionTitle, { textAlign }]}>
            {t("settings.legal")}
          </ThemedText>
          <ThemedText
            style={[styles.sectionDescription, { color: colors.textSecondary, textAlign }]}
          >
            {t("settings.legalDescription")}
          </ThemedText>

          <View
            style={[
              styles.infoCard,
              { backgroundColor: colors.panel, borderColor: colors.border, padding: 0 },
            ]}
          >
            <TouchableOpacity
              style={styles.legalRow}
              onPress={() => Linking.openURL(EXTERNAL_URLS.PRIVACY_POLICY)}
              activeOpacity={0.7}
            >
              <ThemedText style={styles.legalRowLabel}>{t("settings.privacyPolicy")}</ThemedText>
              <Ionicons name="open-outline" size={16} color={colors.muted} />
            </TouchableOpacity>

            <View style={[styles.legalDivider, { borderTopColor: colors.border }]} />

            <TouchableOpacity
              style={styles.legalRow}
              onPress={() => Linking.openURL(EXTERNAL_URLS.TERMS_OF_USE)}
              activeOpacity={0.7}
            >
              <ThemedText style={styles.legalRowLabel}>{t("settings.termsOfUse")}</ThemedText>
              <Ionicons name="open-outline" size={16} color={colors.muted} />
            </TouchableOpacity>
          </View>
        </ThemedView>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  section: {
    padding: 20,
    paddingTop: 8,
  },
  sectionTitle: {
    marginBottom: 8,
  },
  sectionDescription: {
    marginBottom: 16,
    fontSize: 14,
  },
  optionsContainer: {
    gap: 12,
  },
  option: {
    borderRadius: 12,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 70,
  },
  optionContent: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 16,
    marginBottom: 4,
  },
  optionDescription: {
    fontSize: 13,
  },
  checkmark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  checkmarkText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "bold",
  },
  infoCard: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 18,
  },
  versionText: {
    fontSize: 12,
  },
  primaryButton: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
  },
  secondaryButton: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  dangerSeparator: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
    marginBottom: 4,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  infoIcon: {
    marginRight: 8,
  },
  legalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  legalRowLabel: {
    fontSize: 15,
  },
  langCurrentValue: {
    fontSize: 15,
    marginRight: 6,
  },
  langOptionNative: {
    fontSize: 16,
    marginBottom: 2,
  },
  langRestartNote: {
    fontSize: 12,
    marginTop: 8,
  },
  legalDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginHorizontal: 16,
  },
});
