/**
 * Chat message component
 * Displays individual user or bot messages
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import { View, StyleSheet, Platform, Pressable, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn, FadeInDown, LinearTransition } from "react-native-reanimated";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import DirectionalIcon from "@/components/ui/DirectionalIcon";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import ReferencesContainer from "@/components/references/ReferencesContainer";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { startTextAlign } from "@/utils/textAlign";
import { localizeNumber } from "@/utils/languageConfig";
import ReferencesModal from "./ReferencesModal";
import ChatMessageMarkdownRenderer from "./ChatMessageMarkdownRenderer";
import ChatMessageWebView from "./ChatMessageWebView";
import type { Message, Reference } from "@/utils/chatStorage";

interface ChatMessageProps {
  message: Message;
  onSelectionChange?: (selection: { text: string; context: string }) => void;
  isStreaming?: boolean;
}

export default function ChatMessage({ message, onSelectionChange, isStreaming = false }: ChatMessageProps) {
  const { t: t2 } = useTranslation();
  const t = useDeenTheme();
  const { languageCode, isRTL } = useLanguagePreference();
  const textAlign = startTextAlign(isRTL);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const isUser = message.sender === "user";
  const [showReferencesModal, setShowReferencesModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isWeb = Platform.OS === "web";

  const referenceGroups = useMemo(() => {
    const allReferences = Array.isArray(message.references)
      ? message.references
      : [];
    const shia = allReferences.filter(
      (ref) => String(ref.sect || "").toLowerCase() === "shia"
    );
    const sunni = allReferences.filter(
      (ref) => String(ref.sect || "").toLowerCase() === "sunni"
    );

    return {
      allReferences,
      results: { shia, sunni },
      totalCounts: {
        shia: shia.length,
        sunni: sunni.length,
      },
    };
  }, [message.references]);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(message.text);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setCopied(true);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopied(false), 1500);
    } catch (e) {
      console.warn("⚠️ copy to clipboard failed:", e);
    }
  };

  if (isUser) {
    return (
      <Animated.View
        entering={FadeInDown.springify().damping(18).stiffness(180)}
        style={[styles.messageRow, styles.userRow]}
      >
        <View
          accessible
          accessibilityLabel={`${t2("chat.you")}: ${message.text}`}
          style={[styles.userBubble, { backgroundColor: t.userBubble }]}
        >
          <Text selectable style={[styles.userText, { color: t.userBubbleText }]}>
            {message.text}
          </Text>
        </View>
      </Animated.View>
    );
  }

  const references = referenceGroups.allReferences;
  const hasReferences = references.length > 0;

  // Bot message: set straight on the page, like a well-typeset article.
  return (
    <Animated.View
      entering={FadeIn.duration(380)}
      layout={LinearTransition.duration(220)}
      style={styles.messageRow}
    >
      <View style={[styles.botBody, isWeb && styles.webBotBody]}>
        {isWeb ? (
          <ChatMessageMarkdownRenderer markdown={message.text} onSelectionChange={onSelectionChange} />
        ) : (
          <ChatMessageWebView markdown={message.text} onSelectionChange={onSelectionChange} />
        )}

        {!isStreaming && (
          <View style={styles.actions}>
            <Pressable
              onPress={handleCopy}
              hitSlop={8}
              style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={copied ? t2("chat.copiedAccessibility") : t2("chat.copyAccessibility")}
            >
              <Ionicons
                name={copied ? "checkmark" : "copy-outline"}
                size={15}
                color={copied ? t.accent : t.textMuted}
              />
              <Text style={[styles.actionText, { color: copied ? t.accent : t.textMuted }]}>
                {copied ? t2("chat.copied") : t2("chat.copy")}
              </Text>
            </Pressable>
          </View>
        )}

        {hasReferences && !isStreaming && (
          <View style={[styles.sources, { borderColor: t.border }]}>
            <Pressable
              onPress={() => setSourcesOpen((v) => !v)}
              style={({ pressed }) => [styles.sourcesHeader, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={{ expanded: sourcesOpen }}
              accessibilityLabel={`${t2("chat.sourcesTitle")}, ${localizeNumber(references.length, languageCode)}`}
            >
              <Ionicons name="book-outline" size={15} color={t.accent} />
              <Text style={[styles.sourcesTitle, { color: t.text, textAlign }]}>{t2("chat.sourcesTitle")}</Text>
              <Text style={[styles.sourcesCount, { color: t.textMuted }]}>
                {localizeNumber(references.length, languageCode)}
              </Text>
              <Ionicons
                name={sourcesOpen ? "chevron-up" : "chevron-down"}
                size={15}
                color={t.textMuted}
              />
            </Pressable>

            {sourcesOpen && (
              <View>
                {references.map((ref, i) => {
                  const { title, detail } = describeReference(ref, t2);
                  return (
                    <View
                      key={`${title}-${i}`}
                      style={[styles.sourceRow, { borderTopColor: t.border }]}
                    >
                      <View style={[styles.sourceDot, { backgroundColor: ref.type === "quran" ? t.accent : t.textMuted }]} />
                      <View style={styles.sourceTextWrap}>
                        <Text style={[styles.sourceTitle, { color: t.text, textAlign }]} numberOfLines={2}>
                          {title}
                        </Text>
                        {detail ? (
                          <Text style={[styles.sourceDetail, { color: t.textMuted, textAlign }]} numberOfLines={1}>
                            {detail}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
                <Pressable
                  onPress={() => setShowReferencesModal((current) => (isWeb ? !current : true))}
                  style={({ pressed }) => [styles.sourceOpen, { borderTopColor: t.border }, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.sourceOpenText, { color: t.accent }]}>
                    {isWeb && showReferencesModal ? "Hide full text" : t2("chat.readFullText")}
                  </Text>
                  <DirectionalIcon name="arrow-forward" size={14} color={t.accent} />
                </Pressable>
              </View>
            )}

            {isWeb && showReferencesModal ? (
              <View style={styles.inlineReferencesPanel}>
                <ReferencesContainer
                  results={referenceGroups.results}
                  isLoading={false}
                  searchPerformed={true}
                  submittedQuery="Chat response references"
                  bottomPadding={0}
                  topPadding={0}
                  variant="webPanel"
                  totalCounts={referenceGroups.totalCounts}
                  embedded
                />
              </View>
            ) : null}
            {!isWeb ? (
              <ReferencesModal
                visible={showReferencesModal}
                onClose={() => setShowReferencesModal(false)}
                references={references}
              />
            ) : null}
          </View>
        )}
      </View>
    </Animated.View>
  );
}

/** A short, honest label for a citation, built only from fields the API sent. */
function describeReference(ref: Reference, t: TFunction): { title: string; detail: string } {
  if (ref.type === "quran") {
    const verses = ref.verses_covered || [ref.starting_verse, ref.ending_verse].filter(Boolean).join("–");
    const title = [ref.surah_name || ref.title || t("references.quran"), verses].filter(Boolean).join(" ");
    return { title, detail: ref.tafsir_text ? `${t("references.quran")} · ${t("references.tafsir")}` : t("references.quran") };
  }
  const book = ref.book_title || ref.collection || ref.reference || t("references.hadith");
  const title = ref.hadith_no ? `${book}, no. ${ref.hadith_no}` : book;
  const sectKey = ref.sect?.toLowerCase();
  const sect =
    sectKey === "shia" ? t("references.shiaLabel")
    : sectKey === "sunni" ? t("references.sunniLabel")
    : ref.sect ?? "";
  const detail = [ref.author, sect, ref.grade_en].filter(Boolean).join(" · ");
  return { title, detail };
}

const styles = StyleSheet.create({
  messageRow: {
    paddingHorizontal: 20,
    marginBottom: 22,
  },
  userRow: {
    alignItems: "flex-end",
  },
  userBubble: {
    maxWidth: "82%",
    borderRadius: 20,
    borderBottomRightRadius: 6,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  userText: {
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: -0.25,
  },
  botBody: {
    width: "100%",
  },
  webBotBody: {
    maxWidth: "100%",
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginTop: 10,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 4,
  },
  actionText: {
    fontSize: 13,
    fontWeight: "500",
  },
  pressed: {
    opacity: 0.55,
  },
  sources: {
    marginTop: 14,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  sourcesHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sourcesTitle: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: "500",
    letterSpacing: -0.2,
  },
  sourcesCount: {
    fontSize: 13.5,
  },
  sourceRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sourceDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 7,
  },
  sourceTextWrap: {
    flex: 1,
  },
  sourceTitle: {
    fontSize: 14,
    lineHeight: 19,
  },
  sourceDetail: {
    fontSize: 12.5,
    marginTop: 2,
  },
  sourceOpen: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sourceOpenText: {
    fontSize: 14,
    fontWeight: "600",
  },
  inlineReferencesPanel: {
    marginTop: 10,
    width: "100%",
  },
});
