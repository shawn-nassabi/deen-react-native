/**
 * References screen - Search and display Islamic references
 */

import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import DirectionalIcon from "@/components/ui/DirectionalIcon";
import ReferencesHome from "@/components/references/ReferencesHome";
import SavedBooksButton from "@/components/ui/SavedBooksButton";
import Reanimated, { FadeInDown, FadeOut } from "react-native-reanimated";
import GlassSurface from "@/components/ui/GlassSurface";
import { getTabBarClearance } from "@/components/navigation/tabBarMetrics";
import {
  addReferenceSearch,
  clearReferenceHistory,
  loadReferenceHistory,
  type ReferenceSearchEntry,
} from "@/utils/referenceHistory";
import {
  StyleSheet,
  Text,
  Platform,
  View,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  TextInput,
  TouchableOpacity,
  type TextStyle,
} from "react-native";
import PlatformBlurView from "@/components/ui/PlatformBlurView";
import { WebBackHomeButton } from "@/components/ui/WebBackHomeButton";
import WebAppHeader from "@/components/ui/WebAppHeader";
import { Colors } from "@/constants/theme";
import AtmosphereBackground from "@/components/atmosphere/AtmosphereBackground";
import { DeenType } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { LinearGradient } from "expo-linear-gradient";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { searchReferences } from "@/utils/api";
import { startTextAlign } from "@/utils/textAlign";
import ReferencesContainer from "@/components/references/ReferencesContainer";
import SearchInput from "@/components/references/SearchInput";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useWebGlobalTextInputShortcuts } from "@/hooks/use-web-global-text-input-shortcuts";

// Estimated input container height for padding calculations
const INPUT_CONTAINER_HEIGHT = 70;
const WEB_RESULT_LIMITS = [10, 20, 30] as const;
const webInputFocusReset = Platform.select({
  web: {
    outlineStyle: "none",
    outlineWidth: 0,
    boxShadow: "none",
  } as unknown as TextStyle,
});

export default function ReferencesScreen() {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { isRTL } = useLanguagePreference();
  const textAlign = startTextAlign(isRTL);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const deen = useDeenTheme();
  const { isWeb, isDesktop, pagePadding, contentMaxWidth, readingMaxWidth } =
    useResponsiveLayout();
  const blurIntensity = Platform.OS === "android" ? 120 : 60;
  const headerOverlayColor =
    colorScheme === "dark" ? "rgba(0,0,0,0.35)" : "rgba(255,255,255,0.65)";

  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [results, setResults] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [searchPerformed, setSearchPerformed] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [inputFocusRequest, setInputFocusRequest] = useState(0);
  const [webResultLimit, setWebResultLimit] =
    useState<(typeof WEB_RESULT_LIMITS)[number]>(10);
  const webInputRef = useRef<TextInput>(null);

  const [history, setHistory] = useState<ReferenceSearchEntry[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);

  useEffect(() => {
    loadReferenceHistory().then(setHistory);
  }, []);

  const handleSearch = useCallback(async (override?: string) => {
    const q = (typeof override === "string" ? override : query).trim();
    if (!q) return;

    console.log(`🔍 User searching: "${q.substring(0, 50)}..."`);

    // Dismiss keyboard after search
    Keyboard.dismiss();

    setQuery(q);
    setSubmittedQuery(q);
    setSearchPerformed(true);
    setIsLoading(true);
    setResults(null);

    let resultCount: number | null = null;
    try {
      const data = await searchReferences(q);
      setResults(data.response);
      resultCount =
        (Array.isArray(data.response?.shia) ? data.response.shia.length : 0) +
        (Array.isArray(data.response?.sunni) ? data.response.sunni.length : 0);
      console.log(`✅ Reference search completed successfully`);
    } catch (error) {
      console.error("❌ Reference search failed:", error);
      setResults({
        error: t("errors.referencesFailed"),
      });
    } finally {
      setIsLoading(false);
    }
    setHistory(
      await addReferenceSearch({ query: q, resultCount, searchedAt: Date.now() })
    );
  }, [query, t]);

  const handleClearHistory = useCallback(async () => {
    await clearReferenceHistory();
    setHistory([]);
  }, []);

  const handleBackToLibrary = useCallback(() => {
    Keyboard.dismiss();
    setSearchPerformed(false);
    setResults(null);
    setQuery("");
  }, []);

  const handleGlobalTextInput = useCallback((text: string) => {
    setQuery((prev) => `${prev}${text}`);
    setInputFocusRequest((prev) => prev + 1);
    webInputRef.current?.focus();
  }, []);

  useWebGlobalTextInputShortcuts({
    canSubmit: !!query.trim(),
    disabled: isLoading,
    onSubmit: handleSearch,
    onTextInput: handleGlobalTextInput,
  });

  const headerPaddingTop = Math.max(
    insets.top + 12,
    Platform.OS === "ios" ? 64 : 32
  );
  const estimatedHeaderOffset = headerPaddingTop + 64;
  const contentTopOffset = (headerHeight || estimatedHeaderOffset) + 16;
  const webHeaderHeight = 58;

  const limitedResults = useMemo(() => {
    if (!results || results.error) return results;

    return {
      ...results,
      shia: Array.isArray(results.shia)
        ? results.shia.slice(0, webResultLimit)
        : results.shia,
      sunni: Array.isArray(results.sunni)
        ? results.sunni.slice(0, webResultLimit)
        : results.sunni,
    };
  }, [results, webResultLimit]);

  const webTotalCounts = useMemo(
    () => ({
      shia: Array.isArray(results?.shia) ? results.shia.length : 0,
      sunni: Array.isArray(results?.sunni) ? results.sunni.length : 0,
    }),
    [results]
  );

  // Calculate bottom padding
  const bottomPadding = INPUT_CONTAINER_HEIGHT + insets.bottom + 16;

  const handleWebKeyPress = (event: any) => {
    if (Platform.OS !== "web") return;

    const key = event?.key ?? event?.nativeEvent?.key;
    if (key !== "Enter" || event?.shiftKey) return;

    event.preventDefault?.();
    handleSearch();
  };

  if (isWeb) {
    const searchDisabled = isLoading || !query.trim();

    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <WebAppHeader
          maxWidth={contentMaxWidth}
          paddingHorizontal={pagePadding}
          title="Reference Lookup"
          titleGap={14}
          titleStyle={styles.webHeaderTitle}
        />

        <View
          style={[
            styles.webMain,
            {
              paddingHorizontal: pagePadding,
              paddingTop: webHeaderHeight + 48,
            },
          ]}
        >
          <View style={[styles.webRail, { maxWidth: contentMaxWidth }]}>
            <View
              style={[
                styles.webSearchBox,
                {
                  backgroundColor: colors.panel,
                  borderColor: colors.border,
                },
              ]}
            >
              <TextInput
                ref={webInputRef}
                style={[
                  styles.webSearchInput,
                  webInputFocusReset,
                  { color: colors.text },
                ]}
                placeholder="Search for references..."
                placeholderTextColor={colors.textSecondary}
                value={query}
                onChangeText={setQuery}
                multiline
                editable={!isLoading}
                returnKeyType="search"
                enterKeyHint="search"
                blurOnSubmit={false}
                onKeyPress={handleWebKeyPress}
                textAlignVertical="top"
              />

              <TouchableOpacity
                accessibilityLabel="Search references"
                accessibilityRole="button"
                activeOpacity={0.78}
                disabled={searchDisabled}
                onPress={() => handleSearch()}
                style={[
                  styles.webSendButton,
                  {
                    backgroundColor: searchDisabled
                      ? colors.panel2
                      : colors.primary,
                    opacity: searchDisabled ? 0.72 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="arrow-forward-circle"
                  size={17}
                  color={searchDisabled ? colors.muted : "#0a0b09"}
                />
                <ThemedText
                  style={[
                    styles.webSendText,
                    { color: searchDisabled ? colors.muted : "#0a0b09" },
                  ]}
                >
                  Send
                </ThemedText>
              </TouchableOpacity>
            </View>

            <View style={styles.webSearchMetaRow}>
              <View style={styles.webHintRow}>
                <ThemedText
                  style={[styles.webHintText, { color: colors.textSecondary }]}
                >
                  Press
                </ThemedText>
                <ThemedText
                  style={[
                    styles.webKey,
                    {
                      backgroundColor: colors.panel,
                      color: colors.text,
                    },
                  ]}
                >
                  Enter
                </ThemedText>
                <ThemedText
                  style={[styles.webHintText, { color: colors.textSecondary }]}
                >
                  to send ·
                </ThemedText>
                <ThemedText
                  style={[
                    styles.webKey,
                    {
                      backgroundColor: colors.panel,
                      color: colors.text,
                    },
                  ]}
                >
                  Shift + Enter
                </ThemedText>
                <ThemedText
                  style={[styles.webHintText, { color: colors.textSecondary }]}
                >
                  for new line
                </ThemedText>
              </View>

              <View style={styles.webLimitRow}>
                <ThemedText
                  style={[styles.webHintText, { color: colors.textSecondary }]}
                >
                  Results per tradition
                </ThemedText>
                <View
                  style={[
                    styles.webLimitControl,
                    { borderColor: colors.border },
                  ]}
                >
                  {WEB_RESULT_LIMITS.map((limit) => {
                    const selected = webResultLimit === limit;

                    return (
                      <TouchableOpacity
                        key={limit}
                        accessibilityLabel={`Show ${limit} results per tradition`}
                        accessibilityRole="button"
                        activeOpacity={0.75}
                        onPress={() => setWebResultLimit(limit)}
                        style={[
                          styles.webLimitButton,
                          selected && {
                            backgroundColor: colors.primary,
                          },
                        ]}
                      >
                        <ThemedText
                          style={[
                            styles.webLimitText,
                            {
                              color: selected ? "#0a0b09" : colors.textSecondary,
                            },
                          ]}
                        >
                          {limit}
                        </ThemedText>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          </View>

          <View style={styles.webResultsWrap}>
            {isLoading || searchPerformed ? (
              <ReferencesContainer
                results={limitedResults}
                isLoading={isLoading}
                searchPerformed={searchPerformed}
                submittedQuery={submittedQuery}
                bottomPadding={48}
                topPadding={24}
                variant="webPanel"
                totalCounts={webTotalCounts}
              />
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  const tabBarClearance = getTabBarClearance(insets.bottom);
  // Recent searches shown under the focused search bar, filtered as you type.
  const typed = query.trim().toLowerCase();
  const suggestions = history
    .filter((e) => !typed || e.query.toLowerCase().includes(typed))
    .filter((e) => e.query.trim().toLowerCase() !== typed)
    .slice(0, 5);

  const searchBar = (
    <View style={styles.topSearch}>
      <SearchInput
        value={query}
        onChange={setQuery}
        onSubmit={handleSearch}
        isLoading={isLoading}
        focusRequest={inputFocusRequest}
        placeholder={t("library.searchPlaceholder")}
        onFocus={() => setSearchFocused(true)}
        // Short delay so a tap on a suggestion lands before the list hides.
        onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
      />
      {searchFocused && suggestions.length > 0 && (
        <Reanimated.View
          entering={FadeInDown.duration(180)}
          exiting={FadeOut.duration(120)}
          style={[
            styles.suggestPanel,
            {
              backgroundColor: deen.surface,
              borderColor: deen.border,
              shadowOpacity: deen.scheme === "dark" ? 0 : 0.1,
            },
          ]}
          accessibilityLabel={t("library.recentSearches")}
        >
          <View style={styles.suggestHeader}>
            <Text style={[styles.suggestLabel, { color: deen.textSecondary }]} accessibilityRole="header">
              {t("library.recentSearches")}
            </Text>
            <TouchableOpacity
              onPress={handleClearHistory}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t("references.clearRecentLabel")}
            >
              <Text style={[styles.suggestClear, { color: deen.accent }]}>{t("library.clear")}</Text>
            </TouchableOpacity>
          </View>
          {suggestions.map((entry) => (
            <TouchableOpacity
              key={`${entry.query}-${entry.searchedAt}`}
              style={styles.suggestRow}
              onPress={() => {
                Keyboard.dismiss();
                setSearchFocused(false);
                setQuery(entry.query);
                handleSearch(entry.query);
              }}
              accessibilityRole="button"
              accessibilityLabel={t("references.searchAgainLabel", { query: entry.query })}
            >
              <Ionicons name="time-outline" size={18} color={deen.textMuted} />
              <Text style={[styles.suggestText, { color: deen.text }]} numberOfLines={1}>
                {entry.query}
              </Text>
              <DirectionalIcon name="arrow-up-outline" size={16} color={deen.textMuted} style={{ transform: [{ rotate: "-45deg" }] }} />
            </TouchableOpacity>
          ))}
        </Reanimated.View>
      )}
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: deen.bg }]}>
      <AtmosphereBackground variant="quiet" />
      {/* Header: no slab; a clipped copy of the glow keeps it seamless while
          content scrolls beneath, and a short fade softens the edge. */}
      <View style={[styles.header, { paddingTop: headerPaddingTop }]} pointerEvents="box-none">
        <View pointerEvents="none" style={styles.headerClip}>
          <AtmosphereBackground variant="quiet" />
        </View>
        <LinearGradient
          pointerEvents="none"
          colors={[deen.bg + "D9", deen.bg + "00"]}
          style={styles.headerFade}
        />
        <View style={styles.headerContent}>
          <View style={styles.headerLeft}>
            {searchPerformed ? (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t("library.backToLibrary")}
                onPress={handleBackToLibrary}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                style={styles.backButton}
              >
                <DirectionalIcon name="chevron-back" size={22} color={deen.accent} />
                <Text style={[styles.backText, { color: deen.accent }]}>
                  {t("library.backToLibrary")}
                </Text>
              </TouchableOpacity>
            ) : (
              <>
                <Image
                  source={require("@/assets/images/deen-logo-icon.png")}
                  style={[styles.headerLogo, { tintColor: deen.logo }]}
                />
                <Text style={[styles.brandText, { color: deen.logo }]}>deen</Text>
              </>
            )}
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior="padding"
        keyboardVerticalOffset={0}
      >
        {searchPerformed ? (
          <View style={styles.resultsWrap}>
            <View style={{ paddingTop: headerPaddingTop + 52 }}>{searchBar}</View>
            <View style={[styles.content, { paddingHorizontal: pagePadding }]}>
              <ReferencesContainer
                results={results}
                isLoading={isLoading}
                searchPerformed={searchPerformed}
                submittedQuery={submittedQuery}
                bottomPadding={tabBarClearance}
                topPadding={8}
              />
            </View>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={{
              paddingTop: headerPaddingTop + 60,
              paddingBottom: tabBarClearance,
              paddingHorizontal: 20,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.libraryTitleRow}>
              <Text style={[styles.libraryTitle, { color: deen.heading }]} accessibilityRole="header">{t("library.title")}</Text>
              <SavedBooksButton />
            </View>
            <Text style={[styles.librarySubtitle, { color: deen.textSecondary, textAlign }]}>{t("library.subtitle")}</Text>
            <View style={styles.librarySearch}>{searchBar}</View>
            <ReferencesHome
              history={history}
              onSearch={handleSearch}
              onClearHistory={handleClearHistory}
            />
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  topSearch: {
    paddingHorizontal: 8,
  },
  resultsWrap: {
    flex: 1,
  },
  librarySearch: {
    marginHorizontal: -12,
    marginTop: 12,
    marginBottom: 8,
  },
  suggestPanel: {
    marginTop: 8,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    elevation: 4,
  },
  suggestHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  suggestLabel: { fontSize: 13, fontWeight: "600" },
  suggestClear: { fontSize: 13.5, fontWeight: "600" },
  suggestRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 46,
    paddingHorizontal: 16,
  },
  suggestText: { flex: 1, fontSize: 15.5 },
  libraryTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    zIndex: 5,
  },
  libraryTitle: {
    flexShrink: 1,
    ...DeenType.display,
    fontSize: 28,
    lineHeight: 33,
  },
  librarySubtitle: {
    ...DeenType.body,
    fontSize: 15,
    marginTop: 4,
  },
  brandText: {
    fontSize: 21,
    fontWeight: "500",
    letterSpacing: -0.3,
  },
  headerClip: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  headerFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -20,
    height: 20,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  backText: {
    fontSize: 17,
    fontWeight: "600",
  },
  container: {
    flex: 1,
  },
  keyboardAvoid: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  webHeaderTitle: {
    fontSize: 19,
    fontWeight: "500",
    letterSpacing: 0,
  },
  webMain: {
    flex: 1,
    paddingBottom: 48,
  },
  webRail: {
    alignSelf: "center",
    width: "100%",
  },
  webSearchBox: {
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    minHeight: 84,
    paddingBottom: 12,
    paddingLeft: 20,
    paddingRight: 12,
    paddingTop: 14,
  },
  webSearchInput: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    minHeight: 56,
    padding: 0,
  },
  webSendButton: {
    alignItems: "center",
    alignSelf: "flex-end",
    borderRadius: 10,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 30,
    paddingHorizontal: 12,
  },
  webSendText: {
    fontSize: 14,
    fontWeight: "600",
  },
  webSearchMetaRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
    paddingHorizontal: 8,
    paddingTop: 12,
  },
  webHintRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  webHintText: {
    fontSize: 12,
  },
  webKey: {
    borderRadius: 4,
    fontFamily: "Montserrat_600SemiBold",
    fontSize: 11,
    overflow: "hidden",
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  webLimitRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  webLimitControl: {
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: "row",
    minHeight: 36,
    overflow: "hidden",
    padding: 3,
  },
  webLimitButton: {
    alignItems: "center",
    borderRadius: 15,
    justifyContent: "center",
    minWidth: 38,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  webLimitText: {
    fontSize: 12,
    fontWeight: "700",
  },
  webResultsWrap: {
    alignSelf: "center",
    flex: 1,
    marginTop: 16,
    width: "100%",
  },
  header: {
    borderBottomWidth: 1,
    paddingHorizontal: 20,
    paddingBottom: 12,
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    overflow: "hidden",
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  headerLogo: {
    width: 28,
    height: 28,
  },
  headerTitle: {
    fontSize: 17,
  },
  inputContainer: {
    borderTopWidth: 0,
  },
});
