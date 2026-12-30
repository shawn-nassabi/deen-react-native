/**
 * Reference item component
 * Displays individual reference with expandable text and metadata
 * Includes left-to-right reveal animation on mount
 * Condensed by default with tap-to-expand functionality
 */

import React, { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  LayoutAnimation,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useDeenLegacyColors } from "@/hooks/use-deen-legacy-colors";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { setPendingChatPrompt } from "@/utils/pendingChatPrompt";
import {
  referenceId,
  toggleSavedReference,
  useSavedReferences,
} from "@/utils/savedReferences";

interface ReferenceMetadata {
  type?: "hadith" | "quran";
  text?: string;
  text_ar?: string;
  author?: string;
  reference?: string;
  collection?: string;
  volume?: string;
  book_number?: string;
  book_title?: string;
  chapter_number?: string;
  chapter_title?: string;
  hadith_no?: string;
  grade_en?: string;
  surah_name?: string;
  title?: string;
  verses_covered?: string;
  starting_verse?: string;
  ending_verse?: string;
  quran_translation?: string;
  tafsir_text?: string;
}

interface ReferenceItemProps {
  reference: ReferenceMetadata;
  type: "shia" | "sunni";
  animationDelay?: number;
  /** Called when "Ask about this" is tapped, before Chat opens (e.g. to close a sheet). */
  onAskAbout?: () => void;
}

export default function ReferenceItem({
  reference,
  type,
  animationDelay = 0,
  onAskAbout,
}: ReferenceItemProps) {
  const colorScheme = useColorScheme();
  const colors = useDeenLegacyColors();
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const saved = useSavedReferences();
  const isSaved = saved.some(
    (item) => item.id === referenceId(reference as Record<string, unknown>)
  );
  const handleToggleSave = () => {
    toggleSavedReference(reference as Record<string, unknown>, type);
  };

  // Animation values for reveal
  const translateX = useRef(new Animated.Value(-50)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Staggered left-to-right reveal animation
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: 0,
        duration: 400,
        delay: animationDelay,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 400,
        delay: animationDelay,
        useNativeDriver: true,
      }),
    ]).start();
  }, [animationDelay]);

  const metadata = reference || {};
  const isQuran =
    metadata.type === "quran" || Boolean(metadata.surah_name);
  const en = (metadata.text || "").trim();
  const ar = (metadata.text_ar || "").trim();
  const quranTranslation = (metadata.quran_translation || "").trim();
  const tafsirText = (metadata.tafsir_text || "").trim();
  const quranVerseLabel =
    metadata.verses_covered ||
    (metadata.starting_verse && metadata.ending_verse
      ? `${metadata.starting_verse}-${metadata.ending_verse}`
      : metadata.starting_verse || metadata.ending_verse);

  const isEmpty = (value: any) =>
    !value ||
    String(value).trim() === "" ||
    String(value).trim() === "N/A" ||
    String(value).trim() === "unspecified";

  // Build condensed preview with essential metadata
  // Condensed card: title on top, author below, chapter or verses on the right.
  const cardTitle = isQuran
    ? (metadata.surah_name ? String(metadata.surah_name) : t("references.quran"))
    : prettifyTitle(metadata.collection || metadata.book_title || "") || t("references.reference");
  const cardAuthor = isQuran
    ? [metadata.author, metadata.title].filter((v) => !isEmpty(v)).map(String).join(" · ")
    : !isEmpty(metadata.author)
      ? String(metadata.author)
      : "";
  const cardSide = isQuran
    ? quranVerseLabel
      ? t("references.verses", { range: quranVerseLabel })
      : ""
    : !isEmpty(metadata.chapter_number)
      ? t("references.chapterShort", { number: String(metadata.chapter_number).trim() })
      : !isEmpty(metadata.hadith_no)
        ? `#${String(metadata.hadith_no).trim()}`
        : "";
  const textPreview = isQuran
    ? (quranTranslation || tafsirText).substring(0, 80) ||
      t("references.noTranslation")
    : en
      ? en.substring(0, 80)
      : t("references.noText");

  const buildCopyText = () => {
    const lines: string[] = [];

    const add = (label: string, value?: string) => {
      if (value && value.trim() && value.trim() !== "N/A" && value.trim() !== "unspecified") {
        lines.push(`${label}: ${value.trim()}`);
      }
    };

    if (isQuran) {
      const header = [
        metadata.surah_name,
        quranVerseLabel ? `Verses ${quranVerseLabel}` : "",
      ].filter(Boolean).join(" — ");
      if (header) lines.push(header);

      add("Title", metadata.title);

      const sourceParts = [
        metadata.author ? `Author: ${metadata.author}` : "",
        metadata.collection ? `Source: ${metadata.collection}` : "",
      ].filter(Boolean);
      if (sourceParts.length) lines.push(sourceParts.join(" | "));

      if (quranTranslation) {
        lines.push("");
        lines.push("Translation:");
        lines.push(quranTranslation);
      }
      if (tafsirText) {
        lines.push("");
        lines.push("Tafsir:");
        lines.push(tafsirText);
      }
    } else {
      // Header line
      const header = [metadata.collection, metadata.hadith_no ? `Hadith #${metadata.hadith_no}` : ""].filter(Boolean).join(" — ");
      if (header) lines.push(header);

      add("Author", metadata.author);
      add("Reference", metadata.reference);

      // Book line
      const bookParts = [
        metadata.book_title,
        metadata.volume ? `Vol. ${metadata.volume}` : "",
        metadata.book_number ? `Book ${metadata.book_number}` : "",
      ].filter(Boolean);
      if (bookParts.length) lines.push(`Book: ${bookParts.join(", ")}`);

      // Chapter line
      const chapterParts = [
        metadata.chapter_number ? `Chapter ${metadata.chapter_number}` : "",
        metadata.chapter_title,
      ].filter(Boolean);
      if (chapterParts.length) lines.push(chapterParts.join(": "));

      add("Grade", metadata.grade_en);

      if (en) {
        lines.push("");
        lines.push(en);
      }
      if (ar) {
        lines.push("");
        lines.push(ar);
      }
    }

    return lines.join("\n");
  };

  const handleCopy = async () => {
    await Clipboard.setStringAsync(buildCopyText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAskAboutThis = () => {
    const citation = buildCitation();
    const referenceText = isQuran
      ? quranTranslation || tafsirText
      : (reference?.text || "").trim();

    // Template MUST match the spec exactly. Citation is required-ish; if empty,
    // fall back to "this reference" so the sentence stays grammatical.
    const citationSegment = citation || "this reference";
    const referenceKind = isQuran ? "Quran/tafsir reference" : "reference";
    const prompt =
      `Please elaborate on this ${referenceKind} from ${citationSegment}. ` +
      `Help me understand its meaning, the context in which it was given, ` +
      `and how it has traditionally been understood in Islamic scholarship.\n\n` +
      `Reference text: ${referenceText || "(no English text available)"}`;

    setPendingChatPrompt(prompt);
    onAskAbout?.();
    router.push("/(tabs)/chat");
  };

  // Toggle expand/collapse with animation
  const handleToggle = () => {
    if (Platform.OS === "ios" || Platform.OS === "android") {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setIsExpanded(!isExpanded);
  };

  const buildCitation = () => {
    const parts: string[] = [];

    if (isQuran) {
      if (!isEmpty(metadata.surah_name)) parts.push(String(metadata.surah_name).trim());
      if (!isEmpty(quranVerseLabel)) parts.push(`Verses ${String(quranVerseLabel).trim()}`);
      if (!isEmpty(metadata.title)) parts.push(String(metadata.title).trim());
      if (!isEmpty(metadata.author)) parts.push(String(metadata.author).trim());
      if (!isEmpty(metadata.collection)) parts.push(String(metadata.collection).trim());
      if (!isEmpty(metadata.volume)) parts.push(`Vol. ${String(metadata.volume).trim()}`);
    } else {
      if (!isEmpty(metadata.collection)) parts.push(String(metadata.collection).trim());
      if (!isEmpty(metadata.author)) parts.push(String(metadata.author).trim());
      if (!isEmpty(metadata.hadith_no)) parts.push(`Hadith #${String(metadata.hadith_no).trim()}`);

      const bookNumber = !isEmpty(metadata.book_number) ? String(metadata.book_number).trim() : "";
      const bookTitle = !isEmpty(metadata.book_title) ? String(metadata.book_title).trim() : "";
      if (bookNumber && bookTitle) {
        parts.push(`Book ${bookNumber}: ${bookTitle}`);
      } else if (bookNumber) {
        parts.push(`Book ${bookNumber}`);
      } else if (bookTitle) {
        parts.push(bookTitle);
      }

      const chapterNumber = !isEmpty(metadata.chapter_number) ? String(metadata.chapter_number).trim() : "";
      const chapterTitle = !isEmpty(metadata.chapter_title) ? String(metadata.chapter_title).trim() : "";
      if (chapterNumber && chapterTitle) {
        parts.push(`Ch. ${chapterNumber}: ${chapterTitle}`);
      } else if (chapterNumber) {
        parts.push(`Ch. ${chapterNumber}`);
      } else if (chapterTitle) {
        parts.push(chapterTitle);
      }

      if (!isEmpty(metadata.volume)) parts.push(`Vol. ${String(metadata.volume).trim()}`);
      if (!isEmpty(metadata.reference)) parts.push(String(metadata.reference).trim());
      if (!isEmpty(metadata.grade_en)) parts.push(`Graded ${String(metadata.grade_en).trim()}`);
    }

    return parts.join(" · ");
  };

  return (
    <Animated.View
      style={[
        {
          transform: [{ translateX }],
          opacity,
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleToggle}
        style={[
          styles.container,
          isExpanded ? styles.expandedContainer : styles.condensedContainer,
          {
            backgroundColor: colors.panel2,
            borderColor: colors.border,
          },
        ]}
      >
        {isExpanded ? (
          // Expanded View - Show all content
          <>
            {/* Citation Paragraph */}
            {(() => {
              const citation = buildCitation();
              return citation ? (
                <Text style={[styles.citationText, { color: colors.textSecondary }]}>
                  {citation}
                </Text>
              ) : null;
            })()}

            {/* Text Section */}
            <View style={styles.textSection}>
              {isQuran ? (
                <>
                  {quranTranslation ? (
                    <>
                      <Text style={[styles.textLabel, { color: colors.textSecondary }]}>
                        {t("references.translation")}
                      </Text>
                      <Text style={[styles.textContent, { color: colors.text }]}>
                        {quranTranslation}
                      </Text>
                    </>
                  ) : null}
                  {tafsirText ? (
                    <>
                      <Text
                        style={[
                          styles.textLabel,
                          { color: colors.textSecondary, marginTop: 12 },
                        ]}
                      >
                        {t("references.tafsir")}
                      </Text>
                      <Text style={[styles.textContent, { color: colors.text }]}>
                        {tafsirText}
                      </Text>
                    </>
                  ) : null}
                  {!quranTranslation && !tafsirText ? (
                    <Text style={[styles.textContent, { color: colors.textSecondary }]}>
                      {t("references.noTranslation")}
                    </Text>
                  ) : null}
                </>
              ) : (
                <View>
                  {en && (
                    <Text style={[styles.textContent, { color: colors.text }]}>
                      {en}
                    </Text>
                  )}
                  {ar && (
                    <Text
                      style={[
                        styles.textContent,
                        styles.arabicText,
                        { color: colors.text },
                      ]}
                    >
                      {ar}
                    </Text>
                  )}
                  {!en && !ar ? (
                    <Text style={[styles.textContent, { color: colors.textSecondary }]}>
                      {t("references.noText")}
                    </Text>
                  ) : null}
                </View>
              )}
            </View>

            {/* Expanded Footer: Copy + Ask about this + Chevron Up */}
            <View style={styles.expandedFooter}>
              <TouchableOpacity onPress={handleCopy} style={styles.copyButton}>
                <Ionicons
                  name={copied ? "checkmark-done" : "copy-outline"}
                  size={18}
                  color={colors.primary}
                />
                <Text style={[styles.copyButtonText, { color: colors.primary }]}>
                  {copied ? t("chat.copied") : t("chat.copy")}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleToggleSave}
                style={styles.copyButton}
                accessibilityRole="button"
                accessibilityLabel={t(isSaved ? "saved.removeLabel" : "saved.saveLabel")}
                accessibilityState={{ selected: isSaved }}
                hitSlop={8}
              >
                <Ionicons
                  name={isSaved ? "bookmark" : "bookmark-outline"}
                  size={18}
                  color={colors.primary}
                />
                <Text style={[styles.copyButtonText, { color: colors.primary }]}>
                  {t(isSaved ? "saved.savedButton" : "saved.saveButton")}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleAskAboutThis}
                style={[
                  styles.askAboutButton,
                  { backgroundColor: colors.primary + "15", borderColor: colors.primary + "55" },
                ]}
                activeOpacity={0.75}
              >
                <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.primary} />
                <Text style={[styles.askAboutButtonText, { color: colors.primary }]}>
                  {t("saved.askAbout")}
                </Text>
              </TouchableOpacity>

              <Ionicons name="chevron-up" size={20} color={colors.primary} />
            </View>
          </>
        ) : (
          // Condensed View - Show 3-line preview
          <>
            <View style={styles.condensedContent}>
              <View style={styles.cardHeadRow}>
                <View style={styles.cardHeadText}>
                  <Text
                    style={[styles.cardTitle, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {cardTitle}
                  </Text>
                  {cardAuthor ? (
                    <Text
                      style={[styles.cardAuthor, { color: colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {cardAuthor}
                    </Text>
                  ) : null}
                </View>
                {cardSide ? (
                  <View style={[styles.cardSidePill, { backgroundColor: colors.primary + "1A" }]}>
                    <Text style={[styles.cardSideText, { color: colors.primary }]} numberOfLines={1}>
                      {cardSide}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Text preview */}
              <Text
                style={[styles.condensedLine3, { color: colors.textSecondary }]}
                numberOfLines={2}
                ellipsizeMode="tail"
              >
                {textPreview}
              </Text>
            </View>

            <View style={styles.chevronContainer} key="chevron-down">
              <Ionicons
                name="chevron-down"
                size={20}
                color={colors.primary}
              />
            </View>
          </>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

/**
 * Turns collection slugs into readable titles:
 * "nahjul-balagha" → "Nahjul Balagha", "al-kafi" → "Al-Kafi".
 */
function prettifyTitle(raw: string): string {
  const words = String(raw).trim().split(/[-_\s]+/).filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const cap = w.charAt(0).toUpperCase() + w.slice(1);
    // Keep the Arabic article attached: "al kafi" → "Al-Kafi".
    if (w.toLowerCase() === "al" && i + 1 < words.length) {
      const next = words[++i];
      out.push(`${cap}-${next.charAt(0).toUpperCase()}${next.slice(1)}`);
    } else {
      out.push(cap);
    }
  }
  return out.join(" ");
}

const styles = StyleSheet.create({
  cardHeadRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  cardHeadText: { flex: 1, minWidth: 0 },
  cardTitle: { fontSize: 16.5, fontWeight: "600", letterSpacing: -0.2 },
  cardAuthor: { fontSize: 13.5, marginTop: 2 },
  cardSidePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    maxWidth: 120,
  },
  cardSideText: { fontSize: 12.5, fontWeight: "600" },
  container: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  condensedContainer: {
    minHeight: 90,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    overflow: "hidden",
  },
  expandedContainer: {
    padding: 16,
  },
  condensedContent: {
    flex: 1,
    marginRight: 12,
    gap: 4,
    overflow: "hidden",
    maxWidth: "100%",
  },
  condensedLine1: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 18,
  },
  condensedLine2: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
  },
  condensedLine3: {
    fontSize: 13,
    lineHeight: 18,
    fontStyle: "italic",
    opacity: 0.85,
  },
  chevronContainer: {
    marginLeft: 8,
    alignSelf: "center",
    flexShrink: 0,
    width: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  expandedFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginTop: 16,
  },
  copyButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  copyButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
  askAboutButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  askAboutButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
  citationText: {
    fontSize: 13,
    lineHeight: 20,
    fontStyle: "italic",
    marginBottom: 16,
  },
  textSection: {
    borderTopWidth: 1,
    borderTopColor: "rgba(128, 128, 128, 0.2)",
    paddingTop: 16,
    gap: 8,
  },
  textLabel: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: -0.1,
  },
  textContent: {
    fontSize: 14,
    lineHeight: 22,
  },
  arabicText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: "right",
    writingDirection: "rtl",
  },
});
