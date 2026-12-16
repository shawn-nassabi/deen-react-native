/**
 * References container component
 * Handles display of search results with loading states and categorized sections
 * Features tab switching between Shia and Sunni references
 */

import { ThemedText } from "@/components/themed-text";
import { Colors } from "@/constants/theme";
import { ARABIC_SAFE_TEXT, containsArabicScript } from "@/utils/textScript";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  Image,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import ReferenceItem from "./ReferenceItem";
import ReferenceSkeleton from "./ReferenceSkeleton";

interface ReferencesContainerProps {
  results: any;
  isLoading: boolean;
  searchPerformed: boolean;
  submittedQuery: string;
  bottomPadding: number;
  topPadding: number;
}

export default function ReferencesContainer({
  results,
  isLoading,
  searchPerformed,
  submittedQuery,
  bottomPadding,
  topPadding,
}: ReferencesContainerProps) {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { languageCode } = useLanguagePreference();

  // Reference corpus is only available in English and Arabic
  const showNotice = languageCode !== "en" && languageCode !== "ar";

  const renderLanguageNotice = (extraStyle?: object) => (
    <View
      style={[
        styles.languageNotice,
        { backgroundColor: colors.panel2, borderColor: colors.border },
        extraStyle,
      ]}
    >
      <Ionicons
        name="information-circle-outline"
        size={16}
        color={colors.textSecondary}
      />
      <ThemedText
        style={[styles.languageNoticeText, { color: colors.textSecondary }]}
      >
        {t("references.languageNotice")}
      </ThemedText>
    </View>
  );

  // Tab state: 'shia' or 'sunni'
  const [activeTab, setActiveTab] = useState<"shia" | "sunni">("shia");

  // Animation for count text reveal
  const countTranslateX = useRef(new Animated.Value(-50)).current;
  const countOpacity = useRef(new Animated.Value(0)).current;

  // Animate count text when tab changes or results load
  useEffect(() => {
    if (results && (results.shia?.length > 0 || results.sunni?.length > 0)) {
      // Reset animation values
      countTranslateX.setValue(-50);
      countOpacity.setValue(0);

      // Trigger reveal animation
      Animated.parallel([
        Animated.timing(countTranslateX, {
          toValue: 0,
          duration: 400,
          delay: 100,
          useNativeDriver: true,
        }),
        Animated.timing(countOpacity, {
          toValue: 1,
          duration: 400,
          delay: 100,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [activeTab, results]);

  // Loading State
  if (isLoading) {
    return (
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View
          style={[
            styles.loadingContainer,
            { paddingBottom: bottomPadding, paddingTop: topPadding },
          ]}
        >
          <View style={styles.skeletonStack}>
            <ReferenceSkeleton />
            <ReferenceSkeleton />
            <ReferenceSkeleton />
          </View>
          <ThemedText
            style={[styles.loadingText, { color: colors.textSecondary }]}
          >
            {t("references.searching")}
          </ThemedText>
        </View>
      </TouchableWithoutFeedback>
    );
  }

  // No search performed yet
  if (!searchPerformed) {
    return (
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View
          style={[
            styles.centerContainer,
            { paddingBottom: bottomPadding, paddingTop: topPadding },
          ]}
        >
          <Image
            source={require("@/assets/images/deen-logo-icon.png")}
            style={styles.logo}
          />
          <ThemedText
            type="title"
            style={[styles.emptyTitle, { color: colors.text }]}
          >
            {t("references.lookup")}
          </ThemedText>
          <ThemedText
            style={[styles.emptyText, { color: colors.textSecondary }]}
          >
            {t("references.lookupSubtitle")}
          </ThemedText>
          {showNotice && renderLanguageNotice({ marginTop: 16, marginBottom: 0 })}
        </View>
      </TouchableWithoutFeedback>
    );
  }

  // No results found
  if (!results || (!results.shia?.length && !results.sunni?.length)) {
    return (
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View
          style={[
            styles.centerContainer,
            { paddingBottom: bottomPadding, paddingTop: topPadding },
          ]}
        >
          <ThemedText
            style={[styles.emptyText, { color: colors.textSecondary }]}
          >
            {t("references.noResults")}
          </ThemedText>
        </View>
      </TouchableWithoutFeedback>
    );
  }

  // Error state
  if (results.error) {
    return (
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <View
          style={[
            styles.centerContainer,
            { paddingBottom: bottomPadding, paddingTop: topPadding },
          ]}
        >
          <View
            style={[
              styles.errorBox,
              { backgroundColor: colors.panel2, borderColor: colors.border },
            ]}
          >
            <ThemedText style={{ color: "#ff6b6b" }}>
              {results.error}
            </ThemedText>
          </View>
        </View>
      </TouchableWithoutFeedback>
    );
  }

  // Calculate animation delays for staggered entrance
  const shiaRefs = results.shia || [];
  const sunniRefs = results.sunni || [];
  const totalRefs = shiaRefs.length + sunniRefs.length;

  // Determine which references to display based on active tab
  const activeRefs = activeTab === "shia" ? shiaRefs : sunniRefs;
  const hasShiaRefs = shiaRefs.length > 0;
  const hasSunniRefs = sunniRefs.length > 0;

  return (
    <ScrollView
      style={styles.scrollContainer}
      contentContainerStyle={[
        styles.resultsContainer,
        {
          paddingTop: topPadding,
          paddingBottom: bottomPadding,
        },
      ]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      {showNotice && renderLanguageNotice()}

      {/* Query Display */}
      <View
        style={[
          styles.queryCard,
          { backgroundColor: colors.panel2, borderColor: colors.border },
        ]}
      >
        <Text
          style={[
            styles.queryLabel,
            { color: colors.primary },
            containsArabicScript(t("references.yourSearch")) && ARABIC_SAFE_TEXT,
          ]}
        >
          {t("references.yourSearch")}
        </Text>
        <ThemedText style={[styles.queryText, { color: colors.text }]}>
          {submittedQuery}
        </ThemedText>
      </View>

      {/* Tab Switcher */}
      {(hasShiaRefs || hasSunniRefs) && (
        <View style={styles.tabSection}>
          <View style={styles.tabContainer}>
            {/* Shia Tab */}
            <TouchableOpacity
              style={[
                styles.tabButton,
                {
                  backgroundColor:
                    activeTab === "shia" && hasShiaRefs
                      ? colors.primary
                      : colors.panel2,
                  borderColor:
                    activeTab === "shia" && hasShiaRefs
                      ? colors.primary
                      : colors.border,
                },
              ]}
              onPress={() => setActiveTab("shia")}
              activeOpacity={0.7}
              disabled={!hasShiaRefs}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color:
                      activeTab === "shia" && hasShiaRefs
                        ? "#ffffff"
                        : colors.muted,
                    opacity: hasShiaRefs ? 1 : 0.4,
                  },
                ]}
              >
                {t("references.shia")}
              </Text>
            </TouchableOpacity>

            {/* Sunni Tab */}
            <TouchableOpacity
              style={[
                styles.tabButton,
                {
                  backgroundColor:
                    activeTab === "sunni" && hasSunniRefs
                      ? colors.primary
                      : colors.panel2,
                  borderColor:
                    activeTab === "sunni" && hasSunniRefs
                      ? colors.primary
                      : colors.border,
                },
              ]}
              onPress={() => setActiveTab("sunni")}
              activeOpacity={0.7}
              disabled={!hasSunniRefs}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color:
                      activeTab === "sunni" && hasSunniRefs
                        ? "#ffffff"
                        : colors.muted,
                    opacity: hasSunniRefs ? 1 : 0.4,
                  },
                ]}
              >
                {t("references.sunni")}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Count Display - Only for Active Tab */}
          {activeRefs.length > 0 && (
            <Animated.Text
              style={[
                styles.countText,
                {
                  color: colors.textSecondary,
                  transform: [{ translateX: countTranslateX }],
                  opacity: countOpacity,
                },
              ]}
            >
              {t("references.topResults", { count: activeRefs.length })}
            </Animated.Text>
          )}
        </View>
      )}

      {/* Active Tab References */}
      {activeRefs.length > 0 && (
        <View style={styles.section}>
          {activeRefs.map((ref: any, idx: number) => (
            <ReferenceItem
              key={`${activeTab}-${idx}`}
              reference={ref}
              type={activeTab}
              animationDelay={idx * 100}
            />
          ))}
        </View>
      )}

      {/* No references message for active tab */}
      {activeRefs.length === 0 && (hasShiaRefs || hasSunniRefs) && (
        <View style={styles.emptyTabContainer}>
          <ThemedText
            style={[styles.emptyTabText, { color: colors.textSecondary }]}
          >
            {activeTab === "shia" ? t("references.noShiaRefs") : t("references.noSunniRefs")}
          </ThemedText>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flex: 1,
  },
  resultsContainer: {
    padding: 16,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  logo: {
    width: 64,
    height: 64,
    opacity: 0.8,
    marginBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    paddingHorizontal: 16,
    alignItems: "stretch",
  },
  skeletonStack: {
    marginBottom: 16,
  },
  loadingText: {
    fontSize: 16,
    textAlign: "center",
  },
  emptyTitle: {
    marginBottom: 12,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 16,
    textAlign: "center",
    lineHeight: 24,
  },
  errorBox: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    width: "100%",
  },
  languageNotice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
  },
  languageNoticeText: {
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
  queryCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 24,
  },
  queryLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  queryText: {
    fontSize: 15,
    lineHeight: 22,
  },
  tabSection: {
    marginBottom: 24,
  },
  tabContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  tabButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  tabText: {
    fontSize: 15,
    fontWeight: "600",
  },
  countText: {
    fontSize: 13,
    textAlign: "left",
    marginTop: 16,
    fontWeight: "500",
  },
  section: {
    marginBottom: 24,
  },
  emptyTabContainer: {
    paddingVertical: 40,
    alignItems: "center",
  },
  emptyTabText: {
    fontSize: 15,
    textAlign: "center",
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
