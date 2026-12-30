import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { useStreamingText } from "@/hooks/useStreamingText";
import {
  fetchSavedChatDetail,
  getOrCreateSessionId,
  isRateLimitError,
  sendChatMessage,
  startNewConversation,
} from "@/utils/api";
import {
  clearMessages,
  loadMessages,
  purgeExpiredSessions,
  saveMessages,
  type Message,
} from "@/utils/chatStorage";
import { useTranslation } from "react-i18next";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import {
  getChatLanguageLabel,
  languageCodeForChatLanguage,
  type ChatLanguage,
} from "@/utils/chatLanguage";
import { UI_CONSTANTS } from "@/utils/constants";
import {
  consumePendingChatPrompt,
  consumePendingAutoSend,
  consumePendingChatSession,
  consumeNewChatRequest,
  subscribePendingChatPrompt,
} from "@/utils/pendingChatPrompt";

type ChatSelection = { text: string; context: string };

let coldStartHandled = false;

export function useChatController() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingTarget, setStreamingTarget] = useState("");
  const displayedStreamingText = useStreamingText(streamingTarget, isStreaming);
  const [statusMessage, setStatusMessage] = useState("Thinking...");
  const [isNewChatLoading, setIsNewChatLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const { t } = useTranslation();
  const { apiCode: selectedLanguage, setLanguage } = useLanguagePreference();
  // The backend rate-limits chat per user (HTTP 429): tell the user to wait
  // instead of showing the generic failure message.
  const chatErrorText = useCallback(
    (error: unknown) =>
      isRateLimitError(error) ? t("errors.rateLimited") : t("errors.chatFailed"),
    [t]
  );
  const [isLanguageModalVisible, setIsLanguageModalVisible] = useState(false);
  const [inputFocusRequest, setInputFocusRequest] = useState(0);
  const [selection, setSelection] = useState<ChatSelection>({
    text: "",
    context: "",
  });
  const [showSuggestions, setShowSuggestions] = useState(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Session just created here, so it has nothing saved to load. This is an ID, not
  // a flag: on a cold start two sessions are created back to back, and the first
  // must not use up the skip meant for the second.
  const skipLoadForSessionRef = useRef<string | null>(null);
  const initPromiseRef = useRef<Promise<void> | null>(null);
  // Prompt to send automatically once it is in the input (from Home).
  const autoSendRef = useRef<string | null>(null);

  const hasSelection = !!selection.text;
  const hasStartedChat = messages.some((message) => message.sender === "user");
  const canSelectLanguage = !hasStartedChat;
  const selectedLanguageLabel = getChatLanguageLabel(selectedLanguage);

  useEffect(() => {
    const shouldShow = !input.trim();
    if (shouldShow !== showSuggestions) {
      setShowSuggestions(shouldShow);
    }
  }, [input, showSuggestions]);

  useEffect(() => {
    const isColdStart = !coldStartHandled;
    coldStartHandled = true;

    const initialize = async () => {
      console.log(
        isColdStart
          ? "🚀 Chat screen cold-start — starting fresh session"
          : "🚀 Chat screen warm-mount — restoring active session"
      );

      await purgeExpiredSessions();

      if (isColdStart) {
        const freshId = await startNewConversation();
        skipLoadForSessionRef.current = freshId;
        setSessionId(freshId);
        setMessages([]);
        setShowSuggestions(true);
      } else {
        const sid = await getOrCreateSessionId();
        setSessionId(sid);
      }
    };

    initPromiseRef.current = initialize();
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      const seedFromReferences = async (pendingPrompt: string, autoSend: boolean) => {
        console.log("🚀 Chat screen focus — seeding from References 'Ask about this'");
        // On a cold start, initialize() is still running and would clear the
        // seeded messages after the auto-send. Wait for it first, as opening a
        // saved chat does.
        await initPromiseRef.current?.catch(() => undefined);
        if (cancelled) return;
        const freshId = await startNewConversation();
        if (cancelled) return;
        skipLoadForSessionRef.current = freshId;

        setMessages([]);
        setSessionId(freshId);
        setInput(pendingPrompt);
        setShowSuggestions(false);
        setSelection({ text: "", context: "" });
        // Home questions: send as soon as the new session and input are set.
        if (autoSend) autoSendRef.current = pendingPrompt;
      };

      const consumeAndSeed = () => {
        const pendingPrompt = consumePendingChatPrompt();
        const autoSend = consumePendingAutoSend();
        if (pendingPrompt) seedFromReferences(pendingPrompt, autoSend);
      };

      consumeAndSeed();
      // A prompt set while Chat is already focused (Saved sheet in the drawer).
      const unsubscribe = subscribePendingChatPrompt(consumeAndSeed);

      return () => {
        cancelled = true;
        unsubscribe();
      };
    }, [])
  );

  useEffect(() => {
    if (!sessionId) return;

    if (skipLoadForSessionRef.current === sessionId) {
      skipLoadForSessionRef.current = null;
      return;
    }

    const loadInitialMessages = async () => {
      const initial = await loadMessages(sessionId);
      if (initial.length > 0) {
        console.log(`💾 Loaded ${initial.length} message(s) from storage`);
      }
      setMessages(initial);
    };

    loadInitialMessages();
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(() => {
      saveMessages(sessionId, messages);
    }, UI_CONSTANTS.DEBOUNCE_DELAY);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [sessionId, messages]);

  const handleSuggestedQuestion = useCallback((question: string) => {
    setInput(question);
  }, []);

  const handleSelectionChange = useCallback((nextSelection: ChatSelection) => {
    setSelection(nextSelection);
  }, []);

  const handleOpenLanguagePicker = useCallback(() => {
    if (!canSelectLanguage) return;
    setIsLanguageModalVisible((prev) => !prev);
  }, [canSelectLanguage]);

  const handleSelectLanguage = useCallback(
    async (language: ChatLanguage) => {
      if (!canSelectLanguage) return;

      setIsLanguageModalVisible(false);
      const code = languageCodeForChatLanguage(language);
      if (code) await setLanguage(code);
    },
    [canSelectLanguage, setLanguage]
  );

  const handleNewChat = useCallback(async () => {
    if (isLoading || isNewChatLoading) return;

    setIsNewChatLoading(true);

    try {
      if (sessionId) {
        await clearMessages(sessionId);
      }

      const newId = await startNewConversation();
      setSessionId(newId);
      setMessages([]);
      setInput("");
      setShowSuggestions(true);
      setSelection({ text: "", context: "" });

    } catch (e) {
      console.error("❌ Failed to start new chat:", e);
    } finally {
      setIsNewChatLoading(false);
    }
  }, [isLoading, isNewChatLoading, sessionId]);

  const handleSelectChat = useCallback(
    async (selectedSessionId: string) => {
      if (isLoading) return false;

      try {
        const detail = await fetchSavedChatDetail(selectedSessionId);
        if (!detail) return false;

        const hydrated: Message[] = detail.messages.map((message) => ({
          sender: message.role === "user" ? "user" : "bot",
          text: message.content,
        }));

        setMessages(hydrated);
        setSessionId(selectedSessionId);
        setInput("");
        setShowSuggestions(false);
        setSelection({ text: "", context: "" });

        await saveMessages(selectedSessionId, hydrated);
        return true;
      } catch (e) {
        console.error("❌ Failed to load saved chat:", e);
        return false;
      }
    },
    [isLoading]
  );

  // Open a saved chat picked outside this screen (e.g. Home sidebar). Waits
  // for session initialization so a cold-start fresh session can't overwrite it.
  useFocusEffect(
    useCallback(() => {
      const pendingSession = consumePendingChatSession();
      if (!pendingSession) {
        if (consumeNewChatRequest()) {
          let cancelledNew = false;
          (async () => {
            await initPromiseRef.current?.catch(() => undefined);
            if (!cancelledNew) await handleNewChat();
          })();
          return () => {
            cancelledNew = true;
          };
        }
        return;
      }

      let cancelled = false;
      const openPendingSession = async () => {
        await initPromiseRef.current?.catch(() => undefined);
        if (!cancelled) await handleSelectChat(pendingSession);
      };
      openPendingSession();

      return () => {
        cancelled = true;
      };
    }, [handleSelectChat, handleNewChat])
  );

  const handleSendMessage = useCallback(async () => {
    if (!input.trim() || !sessionId || isLoading) return;

    const userMessage: Message = { sender: "user", text: input };
    const botPlaceholder: Message = { sender: "bot", text: "" };

    setMessages((prev) => [...prev, userMessage, botPlaceholder]);
    setInput("");
    setIsLoading(true);
    setIsStreaming(true);
    setStreamingTarget("");
    setStatusMessage("Thinking...");
    setSelection({ text: "", context: "" });

    try {
      await sendChatMessage(
        input,
        sessionId,
        selectedLanguage,
        (fullMessage) => {
          setIsLoading(false);
          setStreamingTarget(fullMessage);
        },
        (responseText, references) => {
          setMessages((prev) => {
            const updated = [...prev];
            const lastIndex = updated.length - 1;
            updated[lastIndex] = {
              sender: "bot",
              text: responseText,
              references,
            };
            return updated;
          });
          setIsStreaming(false);
        },
        (error) => {
          console.error("❌ Chat error:", error);
          setIsLoading(false);
          setIsStreaming(false);
          setStreamingTarget("");
          setMessages((prev) => {
            const updated = [...prev];
            const lastIndex = updated.length - 1;
            updated[lastIndex] = {
              sender: "bot",
              text: chatErrorText(error),
            };
            return updated;
          });
        },
        (status) => {
          setStatusMessage(status.message || "Thinking...");
        }
      );
    } catch (error) {
      console.error("❌ Error in handleSendMessage:", error);
      setIsLoading(false);
      setIsStreaming(false);
      setStreamingTarget("");
      setMessages((prev) => {
        const updated = [...prev];
        const lastIndex = updated.length - 1;
        updated[lastIndex] = {
          sender: "bot",
          text: chatErrorText(error),
        };
        return updated;
      });
    }
  }, [input, sessionId, selectedLanguage, isLoading, chatErrorText]);

  useEffect(() => {
    const pending = autoSendRef.current;
    if (!pending || !sessionId || isLoading || input !== pending) return;
    autoSendRef.current = null;
    handleSendMessage();
  }, [input, sessionId, isLoading, handleSendMessage]);

  const handleGlobalTextInput = useCallback((text: string) => {
    setInput((prev) => `${prev}${text}`);
    setInputFocusRequest((prev) => prev + 1);
  }, []);

  return {
    canSelectLanguage,
    displayedStreamingText,
    handleGlobalTextInput,
    handleNewChat,
    handleOpenLanguagePicker,
    handleSelectChat,
    handleSelectLanguage,
    handleSelectionChange,
    handleSendMessage,
    handleSuggestedQuestion,
    hasSelection,
    input,
    inputFocusRequest,
    isLanguageModalVisible,
    isLoading,
    isNewChatLoading,
    isStreaming,
    messages,
    selectedLanguage,
    selectedLanguageLabel,
    selection,
    sessionId,
    setInput,
    setIsLanguageModalVisible,
    setSelection,
    showSuggestions,
    statusMessage,
  };
}

export type { ChatLanguage };
