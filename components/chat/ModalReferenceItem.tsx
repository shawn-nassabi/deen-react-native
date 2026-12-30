/**
 * Modal Reference Item Component
 * Simplified version of ReferenceItem for modal context
 * Renders without entrance animations for immediate visibility
 */

import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  LayoutAnimation,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import type { Reference } from "@/utils/chatStorage";

interface ModalReferenceItemProps {
  reference: Reference;
  type: "shia" | "sunni";
  index: number;
}

export default function ModalReferenceItem({
  reference,
  type,
  index,
}: ModalReferenceItemProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const metadata = reference || {};

  // Detect quran references either by explicit type or presence of surah_name
  const isQuran =
    reference?.type === "quran" || Boolean(reference?.surah_name);

  // ---- Hadith preview helpers ----
  const hadithText = (reference?.text || "").trim();
  const hadithAr = (reference?.text_ar || "").trim();

  const buildHadithMetadataLine = () => {
    const parts = [];
    if (metadata.collection) parts.push(metadata.collection);
    if (metadata.author) parts.push(metadata.author);
    if (metadata.hadith_no) parts.push(`Hadith #${metadata.hadith_no}`);
    return parts.filter(Boolean).join(" • ");
  };

  const buildHadithSecondaryLine = () => {
    const parts = [];
    if (metadata.chapter_number) parts.push(`Ch. ${metadata.chapter_number}`);
    if (metadata.chapter_title) parts.push(metadata.chapter_title);
    if (metadata.book_title) parts.push(metadata.book_title);
    if (metadata.volume) parts.push(`Vol. ${metadata.volume}`);
    return parts.filter(Boolean).join(" • ");
  };

  // ---- Quran preview helpers ----
  const buildQuranMetadataLine = () => {
    const parts = [];
    if (metadata.surah_name) parts.push(metadata.surah_name);
    if (metadata.verses_covered) parts.push(`Verses ${metadata.verses_covered}`);
    if (metadata.title) parts.push(metadata.title);
    return parts.filter(Boolean).join(" • ");
  };

  const buildQuranSecondaryLine = () => {
    const parts = [];
    if (metadata.author) parts.push(metadata.author);
    if (metadata.collection) parts.push(metadata.collection);
    if (metadata.volume) parts.push(`Vol. ${metadata.volume}`);
    return parts.filter(Boolean).join(" • ");
  };

  const metadataLine1 = isQuran
    ? buildQuranMetadataLine() || t("references.quranReference")
    : buildHadithMetadataLine() || t("references.reference");
  const metadataLine2 = isQuran
    ? buildQuranSecondaryLine()
    : buildHadithSecondaryLine();

  const textPreview = isQuran
    ? (metadata.quran_translation || "").substring(0, 80) || t("references.noTranslation")
    : hadithText ? hadithText.substring(0, 80) : t("references.noText");

  const buildCopyText = () => {
    const lines: string[] = [];

    const add = (label: string, value?: string) => {
      if (value && value.trim() && value.trim() !== "N/A" && value.trim() !== "unspecified") {
        lines.push(`${label}: ${value.trim()}`);
      }
    };

    if (isQuran) {
      // Header line
      const header = [
        metadata.surah_name,
        metadata.verses_covered ? `Verses ${metadata.verses_covered}` : "",
      ].filter(Boolean).join(" — ");
      if (header) lines.push(header);

      if (metadata.title) lines.push(metadata.title);
      const sourceParts = [
        metadata.author ? `Author: ${metadata.author}` : "",
        metadata.collection ? `Source: ${metadata.collection}` : "",
      ].filter(Boolean);
      if (sourceParts.length) lines.push(sourceParts.join(" | "));

      if (metadata.quran_translation) {
        lines.push("");
        lines.push("Translation:");
        lines.push(metadata.quran_translation);
      }
      if (metadata.tafsir_text) {
        lines.push("");
        lines.push("Tafsir:");
        lines.push(metadata.tafsir_text);
      }
    } else {
      // Hadith format
      const header = [
        metadata.collection,
        metadata.hadith_no ? `Hadith #${metadata.hadith_no}` : "",
      ].filter(Boolean).join(" — ");
      if (header) lines.push(header);

      add("Author", metadata.author);
      add("Reference", metadata.reference);

      const bookParts = [
        metadata.book_title,
        metadata.volume ? `Vol. ${metadata.volume}` : "",
        metadata.book_number ? `Book ${metadata.book_number}` : "",
      ].filter(Boolean);
      if (bookParts.length) lines.push(`Book: ${bookParts.join(", ")}`);

      const chapterParts = [
        metadata.chapter_number ? `Chapter ${metadata.chapter_number}` : "",
        metadata.chapter_title,
      ].filter(Boolean);
      if (chapterParts.length) lines.push(chapterParts.join(": "));

      add("Grade", metadata.grade_en);

      if (hadithText) {
        lines.push("");
        lines.push(hadithText);
      }
      if (hadithAr) {
        lines.push("");
        lines.push(hadithAr);
      }
    }

    return lines.join("\n");
  };

  const handleCopy = async () => {
    await Clipboard.setStringAsync(buildCopyText());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggle = () => {
    if (Platform.OS === "ios" || Platform.OS === "android") {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
    setIsExpanded(!isExpanded);
  };

  const buildCitation = () => {
    const isEmpty = (value: any) =>
      !value ||
      String(value).trim() === "" ||
      String(value).trim() === "N/A" ||
      String(value).trim() === "unspecified";

    const parts: string[] = [];

    if (isQuran) {
      if (!isEmpty(metadata.surah_name)) parts.push(String(metadata.surah_name).trim());
      if (!isEmpty(metadata.verses_covered)) parts.push(`Verses ${String(metadata.verses_covered).trim()}`);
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
        // Expanded View
        <>
          {(() => {
            const citation = buildCitation();
            return citation ? (
              <Text style={[styles.citationText, { color: colors.textSecondary }]}>
                {citation}
              </Text>
            ) : null;
          })()}

          <View style={styles.textSection}>
            {isQuran ? (
              <>
                {metadata.quran_translation ? (
                  <>
                    <Text style={[styles.textLabel, { color: colors.textSecondary }]}>
                      {t("references.translation")}
                    </Text>
                    <Text style={[styles.textContent, { color: colors.text }]}>
                      {metadata.quran_translation}
                    </Text>
                  </>
                ) : null}
                {metadata.tafsir_text ? (
                  <>
                    <Text style={[styles.textLabel, { color: colors.textSecondary, marginTop: 12 }]}>
                      {t("references.tafsir")}
                    </Text>
                    <Text style={[styles.textContent, { color: colors.text }]}>
                      {metadata.tafsir_text}
                    </Text>
                  </>
                ) : null}
              </>
            ) : (
              <View>
                {hadithText ? (
                  <Text style={[styles.textContent, { color: colors.text }]}>
                    {hadithText}
                  </Text>
                ) : null}
                {hadithAr ? (
                  <Text
                    style={[
                      styles.textContent,
                      styles.arabicText,
                      { color: colors.text },
                    ]}
                  >
                    {hadithAr}
                  </Text>
                ) : null}
              </View>
            )}
          </View>

          {/* Expanded Footer: Copy + Chevron Up */}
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
            <Ionicons name="chevron-up" size={20} color={colors.primary} />
          </View>
        </>
      ) : (
        // Condensed View
        <>
          <View style={styles.condensedContent}>
            <Text
              style={[styles.condensedLine1, { color: colors.text }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {metadataLine1}
            </Text>
            {metadataLine2 ? (
              <Text
                style={[styles.condensedLine2, { color: colors.textSecondary }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {metadataLine2}
              </Text>
            ) : null}
            <Text
              style={[styles.condensedLine3, { color: colors.textSecondary }]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {textPreview}
            </Text>
          </View>
          <View style={styles.chevronContainer}>
            <Ionicons name="chevron-down" size={20} color={colors.primary} />
          </View>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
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
    justifyContent: "space-between",
    alignItems: "center",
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
    textTransform: "uppercase",
    letterSpacing: 0.5,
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

