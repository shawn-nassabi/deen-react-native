import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Modal,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  LayoutAnimation,
  Platform,
  Keyboard,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ThemedText } from "@/components/themed-text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAuth } from "@/hooks/useAuth";
import { elaborateSelectionStream, ElaborationPayload } from "@/utils/api";
import * as Haptics from "expo-haptics";
import { useTranslation } from "react-i18next";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { startTextAlign } from "@/utils/textAlign";
import Markdown from "react-native-markdown-display";

interface ElaborationModalProps {
  visible: boolean;
  onClose: () => void;
  contextText: string;
  lessonTitle: string;
  treeTitle: string;
  lessonSummary: string;
  initialQuery?: string; // Optional initial query (e.g. selected text)
}

export default function ElaborationModal({
  visible,
  onClose,
  contextText,
  lessonTitle,
  treeTitle,
  lessonSummary,
  initialQuery,
}: ElaborationModalProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { user } = useAuth();
  const { t } = useTranslation();
  // Answers come back in the app language; align them to its direction.
  const { apiCode, isRTL } = useLanguagePreference();
  const textAlign = startTextAlign(isRTL);
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  // The pageSheet reaches the bottom of the screen, so on iOS the keyboard
  // overlaps it by exactly its own height. Pad by that height directly:
  // KeyboardAvoidingView mis-measures inside a pageSheet (it sees the sheet's
  // coordinates, not the window's) and left the input half covered.
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    if (Platform.OS !== "ios") return; // Android resizes the window itself
    const animate = (duration: number) =>
      LayoutAnimation.configureNext({
        duration: duration > 10 ? duration : 250,
        update: { type: LayoutAnimation.Types.keyboard },
      });
    const showSub = Keyboard.addListener("keyboardWillShow", (e) => {
      animate(e.duration);
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener("keyboardWillHide", (e) => {
      animate(e.duration);
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (visible) {
      setQuery(initialQuery || "");
      setResponse("");
      setError("");

      if (initialQuery) {
        // Auto-send if we have an initial query (selected text)
        handleAsk(initialQuery);
      } else {
        setLoading(false);
      }
    }
  }, [visible, initialQuery]);

  const handleAsk = async (textToAsk: string) => {
    if (!textToAsk.trim()) return;

    Keyboard.dismiss();
    setLoading(true);
    setResponse("");
    setError("");

    // Haptic feedback
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const userId = user?.id;
    if (!userId) {
      setLoading(false);
      setError(t("hikmah.signInAgain"));
      return;
    }

    const payload: ElaborationPayload = {
      selected_text: textToAsk,
      context_text: contextText,
      hikmah_tree_name: treeTitle,
      lesson_name: lessonTitle,
      lesson_summary: lessonSummary,
      user_id: userId,
      language: apiCode,
    };

    try {
      await elaborateSelectionStream(
        payload,
        (chunk) => {
          setResponse(chunk);
        },
        { signal: controller.signal }
      );
    } catch (err: any) {
      if (!err.message?.includes("aborted")) {
        console.error("Elaboration failed:", err);
        setError(t("hikmah.elaborationFailed"));
      }
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };

  const handleClose = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View
        style={[
          styles.container,
          { backgroundColor: colors.background, paddingBottom: keyboardHeight },
        ]}
      >
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <ThemedText type="subtitle">{t("chat.askDeen")}</ThemedText>
          <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={styles.content}
          contentContainerStyle={styles.scrollContent}
          onContentSizeChange={() =>
            scrollViewRef.current?.scrollToEnd({ animated: true })
          }
        >
          {/* Selected Text Preview (Only if auto-sent) */}
          {initialQuery && (
            <View
              style={[
                styles.selectedTextPreview,
                { backgroundColor: colors.panel2, borderColor: colors.border },
              ]}
            >
              <ThemedText
                style={{
                  fontSize: 12,
                  color: colors.textSecondary,
                  marginBottom: 4,
                  textAlign,
                }}
              >
                {t("hikmah.selectedText")}
              </ThemedText>
              <ThemedText style={{ fontStyle: "italic", color: colors.text, textAlign }}>
                {`"${initialQuery}"`}
              </ThemedText>
            </View>
          )}

          {/* Introduction / Context (Only if NOT auto-sent) */}
          {!initialQuery && !response && !loading && !error && (
            <View style={[styles.intro, { backgroundColor: colors.panel }]}>
              <Ionicons name="sparkles" size={24} color={colors.primary} />
              <ThemedText style={{ textAlign: "center", marginTop: 12 }}>
                {t("hikmah.askIntro")}
              </ThemedText>
            </View>
          )}

          {/* Loading State */}
          {loading && !response && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <ThemedText
                style={{ marginTop: 16, color: colors.textSecondary }}
              >
                {t("chat.thinking")}
              </ThemedText>
            </View>
          )}

          {/* Response */}
          {response ? (
            <View
              style={[
                styles.responseCard,
                { backgroundColor: colors.panel, borderColor: colors.border },
              ]}
            >
              <View style={styles.botHeader}>
                <View
                  style={[styles.botIcon, { backgroundColor: colors.primary }]}
                >
                  <Image
                    source={require("@/assets/images/deen-logo-icon.png")}
                    style={{ width: 16, height: 16, tintColor: "#fff" }}
                    resizeMode="contain"
                  />
                </View>
                <ThemedText type="defaultSemiBold">{t("hikmah.deenAi")}</ThemedText>
              </View>
              <Markdown
                style={{
                  body: {
                    color: colors.text,
                    fontSize: 16,
                    lineHeight: 24,
                    textAlign,
                  },
                  paragraph: { marginBottom: 12, textAlign },
                  heading1: { textAlign },
                  heading2: { textAlign },
                  heading3: { textAlign },
                  list_item: { textAlign },
                }}
              >
                {response}
              </Markdown>
              {loading && (
                <ActivityIndicator
                  size="small"
                  color={colors.primary}
                  style={{ alignSelf: "flex-start", marginTop: 8 }}
                />
              )}
            </View>
          ) : null}

          {/* Error */}
          {error ? (
            <View
              style={[
                styles.errorCard,
                { backgroundColor: colors.errorBackground },
              ]}
            >
              <ThemedText style={{ color: colors.error, textAlign }}>{error}</ThemedText>
            </View>
          ) : null}
        </ScrollView>

        {/* Input Area - Hidden if auto-sent (selected text mode) */}
        {!initialQuery && (
          <View
            style={[
              styles.inputContainer,
              { borderTopColor: colors.border, backgroundColor: colors.panel },
              // Home-indicator padding isn't needed while the keyboard is up.
              keyboardHeight > 0 && styles.inputContainerKeyboardOpen,
            ]}
          >
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  color: colors.text,
                  borderColor: colors.border,
                },
              ]}
              placeholder={t("hikmah.elaborationPlaceholder")}
              placeholderTextColor={colors.muted}
              value={query}
              onChangeText={setQuery}
              multiline
              maxLength={500}
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                {
                  backgroundColor: query.trim()
                    ? colors.primary
                    : colors.border,
                },
              ]}
              disabled={!query.trim() || loading}
              onPress={() => {
                const text = query;
                setQuery("");
                handleAsk(text);
              }}
            >
              {loading ? (
                <ActivityIndicator
                  size="small"
                  color={query.trim() ? "#fff" : colors.textSecondary}
                />
              ) : (
                <Ionicons
                  name="arrow-up"
                  size={20}
                  color={query.trim() ? "#fff" : colors.textSecondary}
                />
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 4,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  intro: {
    padding: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  loadingContainer: {
    padding: 40,
    alignItems: "center",
  },
  responseCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20,
  },
  botHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  botIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  errorCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  inputContainer: {
    padding: 16,
    paddingBottom: Platform.OS === "ios" ? 40 : 16,
    borderTopWidth: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
  },
  inputContainerKeyboardOpen: {
    paddingBottom: 12,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderWidth: 1,
    fontSize: 16,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  selectedTextPreview: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 20,
  },
});
