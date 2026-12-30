/**
 * Chat screen - Main chat interface with streaming AI responses
 */

import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  AccessibilityInfo,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { setStatusBarStyle } from "expo-status-bar";
import { useFocusEffect } from "expo-router";

import ChatEmptyState from "@/components/chat/ChatEmptyState";
import ChatHistoryDrawer from "@/components/chat/ChatHistoryDrawer";
import ChatInput from "@/components/chat/ChatInput";
import ChatMessage from "@/components/chat/ChatMessage";
import ChatWebScreen from "@/components/chat/ChatWebScreen";
import ElaborationModal from "@/components/hikmah/ElaborationModal";
import { ThemedText } from "@/components/themed-text";
import ThinkingIndicator from "@/components/chat/ThinkingIndicator";
import ChatWelcome from "@/components/chat/ChatWelcome";
import AtmosphereBackground from "@/components/atmosphere/AtmosphereBackground";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { WebBackHomeButton } from "@/components/ui/WebBackHomeButton";
import { getTabBarClearance } from "@/components/navigation/tabBarMetrics";
import { Colors } from "@/constants/theme";
import { useChatController } from "@/hooks/useChatController";
import { useAuth } from "@/hooks/useAuth";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { useWebGlobalTextInputShortcuts } from "@/hooks/use-web-global-text-input-shortcuts";
import type { Message } from "@/utils/chatStorage";
import { CHAT_LANGUAGES } from "@/utils/chatLanguage";

// Estimated input container height for padding calculations
const INPUT_CONTAINER_HEIGHT = 70;
const HEADER_HORIZONTAL_PADDING = 20;
const HEADER_BOTTOM_PADDING = 14;
const HEADER_HEIGHT = 40;
const HEADER_ACTION_HIT_SLOP = { top: 12, right: 12, bottom: 12, left: 12 };

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { isWeb, isDesktop, pagePadding, contentMaxWidth, readingMaxWidth } =
    useResponsiveLayout();
  const deen = useDeenTheme();

  const { status: authStatus } = useAuth();
  const isAuthenticated = authStatus === "signedIn";
  const { t } = useTranslation();

  const {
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
    showSuggestions,
    statusMessage,
  } = useChatController();

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(deen.statusBar);
      // Hand back to the app theme (root layout), not the phone's setting.
      return () => setStatusBarStyle(deen.statusBar);
    }, [deen.statusBar])
  );

  // Tell screen-reader users when an answer has finished arriving.
  const wasBusy = useRef(false);
  useEffect(() => {
    const busy = isLoading || isStreaming;
    if (wasBusy.current && !busy) {
      const last = messages[messages.length - 1];
      if (last && last.sender !== "user") {
        AccessibilityInfo.announceForAccessibility("Deen replied");
      }
    }
    wasBusy.current = busy;
  }, [isLoading, isStreaming, messages]);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isElaborationModalVisible, setIsElaborationModalVisible] =
    useState(false);
  const flatListRef = useRef<FlatList<Message>>(null);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  // How much of the screen the keyboard covers, measured from where it starts.
  const [keyboardInset, setKeyboardInset] = useState(0);
  // The mobile tab bar floats over the bottom of the screen, so the input sits
  // above it. While typing, the keyboard covers the tab bar and the input only
  // needs a small gap above the keyboard.
  const tabBarClearance = isWeb ? 0 : getTabBarClearance(insets.bottom, 8);
  const inputBottomGap = isKeyboardVisible ? 0 : tabBarClearance;

  const headerPaddingTop = insets.top + 4;
  // Start the first message below the header fade (24 pt) so it is never washed out.
  const messagesPaddingTop = headerPaddingTop + HEADER_HEIGHT + 24 + 8;

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";

    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      // Move the composer in step with the keyboard (KeyboardAvoidingView
      // animates the same frame), so nothing jumps.
      LayoutAnimation.configureNext(
        LayoutAnimation.create(e.duration || 250, LayoutAnimation.Types.keyboard, "opacity")
      );
      setIsKeyboardVisible(true);
      setKeyboardInset(
        Math.max(0, Dimensions.get("window").height - e.endCoordinates.screenY)
      );
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });
    const hideSub = Keyboard.addListener(hideEvent, (e) => {
      LayoutAnimation.configureNext(
        LayoutAnimation.create(e.duration || 250, LayoutAnimation.Types.keyboard, "opacity")
      );
      setIsKeyboardVisible(false);
      setKeyboardInset(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleDrawerSelectChat = useCallback(
    async (selectedSessionId: string) => {
      const didSelect = await handleSelectChat(selectedSessionId);
      if (didSelect) {
        setIsDrawerOpen(false);
      }
    },
    [handleSelectChat]
  );

  useWebGlobalTextInputShortcuts({
    canSubmit: !!input.trim() && !!sessionId,
    disabled:
      isLoading ||
      isLanguageModalVisible ||
      isDrawerOpen ||
      isElaborationModalVisible,
    onSubmit: handleSendMessage,
    onTextInput: handleGlobalTextInput,
  });

  const renderMessage = useCallback(
    ({ item, index }: { item: Message; index: number }) => {
      if (
        item.sender === "bot" &&
        !item.text &&
        !item.references &&
        isLoading &&
        index === messages.length - 1
      ) {
        return null;
      }

      const isThisStreaming =
        isStreaming && item.sender === "bot" && index === messages.length - 1;

      const messageToRender: Message = isThisStreaming
        ? { ...item, text: displayedStreamingText }
        : item;

      return (
        <View
          style={[
            styles.messageRail,
            isDesktop && { maxWidth: readingMaxWidth },
          ]}
        >
          <ChatMessage
            message={messageToRender}
            onSelectionChange={handleSelectionChange}
            isStreaming={isThisStreaming}
          />
        </View>
      );
    },
    [
      displayedStreamingText,
      handleSelectionChange,
      isDesktop,
      isLoading,
      isStreaming,
      messages.length,
      readingMaxWidth,
    ]
  );

  // The list already ends where the composer begins (they are stacked), so
  // it only needs a little breathing room of its own.
  const bottomPadding = 20;
  const screenHeight = Dimensions.get("window").height;
  const emptyStateHeight = Math.max(
    0,
    screenHeight - messagesPaddingTop - bottomPadding - INPUT_CONTAINER_HEIGHT - inputBottomGap
  );

  const emptyComponent = useMemo(() => {
    if (isLoading && messages.length === 0) return null;

    if (!isWeb) {
      return (
        <ChatWelcome
          showSuggestions={showSuggestions}
          onQuestionClick={handleSuggestedQuestion}
          showLanguageSelector={canSelectLanguage}
          selectedLanguageLabel={selectedLanguageLabel}
          onPressLanguageSelector={handleOpenLanguagePicker}
        />
      );
    }

    return (
      <ChatEmptyState
        showSuggestions={showSuggestions}
        onQuestionClick={handleSuggestedQuestion}
        showLanguageSelector={canSelectLanguage}
        selectedLanguageLabel={selectedLanguageLabel}
        selectedLanguage={selectedLanguage}
        onPressLanguageSelector={handleOpenLanguagePicker}
        isLanguageDropdownVisible={isLanguageModalVisible}
        languageOptions={CHAT_LANGUAGES}
        onSelectLanguage={handleSelectLanguage}
        pillBackgroundColor={colors.panel2}
        pillBorderColor={colors.border}
        pillTextColor={colors.text}
        dropdownBackgroundColor={colors.panel}
        dropdownSelectedColor={colors.primary + "18"}
        accentColor={colors.primary}
        textSecondaryColor={colors.textSecondary}
        minHeight={emptyStateHeight}
      />
    );
  }, [
    canSelectLanguage,
    colors.border,
    colors.panel,
    colors.panel2,
    colors.primary,
    colors.text,
    colors.textSecondary,
    emptyStateHeight,
    handleOpenLanguagePicker,
    handleSelectLanguage,
    handleSuggestedQuestion,
    isLanguageModalVisible,
    isLoading,
    isWeb,
    messages.length,
    selectedLanguage,
    selectedLanguageLabel,
    showSuggestions,
  ]);

  const renderFooter = useCallback(() => {
    if (!isLoading) return null;

    return (
      <View
        style={[
          styles.loadingContainer,
          isDesktop && {
            alignSelf: "center",
            maxWidth: readingMaxWidth,
            width: "100%",
          },
        ]}
      >
        <ThinkingIndicator message={statusMessage} />
      </View>
    );
  }, [isDesktop, isLoading, readingMaxWidth, statusMessage]);

  const askDeenFab = hasSelection ? (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={() => setIsElaborationModalVisible(true)}
      style={[
        styles.askDeenFab,
        {
          backgroundColor: colors.panel,
          borderColor: colors.primary,
          bottom: INPUT_CONTAINER_HEIGHT + inputBottomGap + 12,
          shadowColor: colors.primary,
        },
      ]}
    >
      <View style={[styles.askDeenFabIcon, { backgroundColor: colors.primary }]}>
        <Image
          source={require("@/assets/images/deen-logo-icon.png")}
          style={{ width: 20, height: 20, tintColor: "#fff" }}
          resizeMode="contain"
        />
      </View>
      <ThemedText style={{ color: colors.primary, fontWeight: "600" }}>
        {t("chat.askDeen")}
      </ThemedText>
    </TouchableOpacity>
  ) : null;

  const elaborationModal = (
    <ElaborationModal
      visible={isElaborationModalVisible}
      onClose={() => setIsElaborationModalVisible(false)}
      contextText={selection.context}
      lessonTitle=""
      treeTitle=""
      lessonSummary=""
      initialQuery={selection.text}
    />
  );

  if (isWeb) {
    return (
      <ChatWebScreen
        askDeenFab={askDeenFab}
        canSelectLanguage={canSelectLanguage}
        colors={colors}
        contentMaxWidth={contentMaxWidth}
        elaborationModal={elaborationModal}
        flatListRef={flatListRef}
        handleDrawerSelectChat={handleDrawerSelectChat}
        handleNewChat={handleNewChat}
        handleOpenLanguagePicker={handleOpenLanguagePicker}
        handleSelectLanguage={handleSelectLanguage}
        handleSendMessage={handleSendMessage}
        handleSuggestedQuestion={handleSuggestedQuestion}
        input={input}
        inputFocusRequest={inputFocusRequest}
        isAuthenticated={isAuthenticated}
        isDrawerOpen={isDrawerOpen}
        isLanguageModalVisible={isLanguageModalVisible}
        isLoading={isLoading}
        isNewChatLoading={isNewChatLoading}
        messages={messages}
        pagePadding={pagePadding}
        readingMaxWidth={readingMaxWidth}
        renderFooter={renderFooter}
        renderMessage={renderMessage}
        screenHeight={screenHeight}
        selectedLanguage={selectedLanguage}
        selectedLanguageLabel={selectedLanguageLabel}
        sessionId={sessionId}
        setInput={setInput}
        setIsDrawerOpen={setIsDrawerOpen}
        showSuggestions={showSuggestions}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: deen.bg }]}>
      <Modal
        transparent
        animationType="fade"
        visible={isLanguageModalVisible && !isDesktop}
        onRequestClose={() => setIsLanguageModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            activeOpacity={1}
            style={StyleSheet.absoluteFill}
            onPress={() => setIsLanguageModalVisible(false)}
          />
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.panel, borderColor: colors.border },
            ]}
          >
            <ThemedText type="subtitle" style={styles.modalTitle}>
              {t("chat.chooseLanguage")}
            </ThemedText>
            <View style={styles.modalOptions}>
              {CHAT_LANGUAGES.map((language) => {
                const isSelected = language.value === selectedLanguage;

                return (
                  <TouchableOpacity
                    key={language.value}
                    activeOpacity={0.8}
                    onPress={() => handleSelectLanguage(language.value)}
                    style={[
                      styles.modalOptionRow,
                      { borderColor: colors.border },
                    ]}
                  >
                    <ThemedText
                      style={[
                        styles.modalOptionLabel,
                        { color: colors.text },
                      ]}
                    >
                      {language.label}
                    </ThemedText>
                    {isSelected ? (
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={colors.primary}
                      />
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      <AtmosphereBackground variant="quiet" />

      {/* Header: no slab or divider; the list fades out beneath it. */}
      <View style={[styles.header, { paddingTop: insets.top + 4 }]} pointerEvents="box-none">
        {/* The same glow, clipped to the header, so scrolled text slides under
            an opaque but seamless top; a short fade softens the edge below. */}
        <View pointerEvents="none" style={styles.headerClip}>
          <AtmosphereBackground variant="quiet" />
        </View>
        <LinearGradient
          pointerEvents="none"
          colors={[deen.bg + "D9", deen.bg + "00"]}
          style={styles.headerFade}
        />
        <View
          style={[
            styles.headerContent,
            isDesktop && { alignSelf: "center", maxWidth: readingMaxWidth },
          ]}
        >
          <View style={styles.headerSide}>
            <WebBackHomeButton />
            <TouchableOpacity
              hitSlop={HEADER_ACTION_HIT_SLOP}
              onPress={() => setIsDrawerOpen((prev) => !prev)}
              activeOpacity={0.6}
              accessibilityRole="button"
              accessibilityLabel={t("chat.history")}
            >
              <Ionicons name="menu" size={22} color={deen.text} />
            </TouchableOpacity>
          </View>
          <View style={styles.headerCenter} accessibilityRole="header">
            <Image
              source={require("@/assets/images/deen-logo-icon.png")}
              style={[styles.headerLogo, { tintColor: deen.logo }]}
            />
            <Text style={[styles.headerTitle, { color: deen.text }]}>{t("tabs.chat")}</Text>
          </View>
          <View style={[styles.headerSide, styles.headerSideRight]}>
            <TouchableOpacity
              hitSlop={HEADER_ACTION_HIT_SLOP}
              onPress={handleNewChat}
              disabled={isNewChatLoading || messages.length === 0}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t("sidebar.newChat")}
              accessibilityState={{ disabled: isNewChatLoading || messages.length === 0 }}
              style={[
                styles.newChatButton,
                {
                  backgroundColor: deen.scheme === "dark" ? deen.surfaceRaised : "#FFFFFF",
                  borderColor: deen.border,
                  shadowOpacity: deen.scheme === "dark" ? 0 : 0.08,
                  opacity: messages.length === 0 ? 0.45 : 1,
                },
              ]}
            >
              <Ionicons name="create-outline" size={19} color={deen.text} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        style={[
          styles.keyboardAvoid,
          Platform.OS === "ios" && { paddingBottom: keyboardInset },
        ]}
        behavior={Platform.OS === "ios" ? undefined : "padding"}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(_, index) => `message-${index}`}
          contentContainerStyle={[
            styles.messagesList,
            {
              paddingBottom: bottomPadding,
              paddingTop: messagesPaddingTop,
            },
          ]}
          ListEmptyComponent={emptyComponent}
          // The empty welcome screen stays still; scrolling starts with messages.
          scrollEnabled={messages.length > 0}
          ListFooterComponent={renderFooter}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          removeClippedSubviews={false}
        />

        <View
          style={[
            styles.inputContainer,
            inputBottomGap > 0 && { paddingBottom: inputBottomGap },
            isDesktop && {
              alignSelf: "center",
              maxWidth: readingMaxWidth,
              width: "100%",
            },
          ]}
        >
          <ChatInput
            value={input}
            onChange={setInput}
            onSubmit={handleSendMessage}
            isLoading={isLoading}
            focusRequest={inputFocusRequest}
          />
        </View>
      </KeyboardAvoidingView>

      {askDeenFab}
      {elaborationModal}

      {/* Above the floating header (zIndex 10) so the drawer covers it. */}
      <View
        style={styles.drawerLayer}
        pointerEvents="box-none"
        accessibilityElementsHidden={!isDrawerOpen}
        importantForAccessibility={isDrawerOpen ? "auto" : "no-hide-descendants"}
      >
        <ChatHistoryDrawer
          visible={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          onSelectChat={handleDrawerSelectChat}
          onNewChat={handleNewChat}
          activeSessionId={sessionId}
          isAuthenticated={isAuthenticated}
          isLoadingChat={isLoading}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  askDeenFab: {
    alignItems: "center",
    borderRadius: 24,
    borderWidth: 2,
    elevation: 6,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    position: "absolute",
    right: 16,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    zIndex: 5,
  },
  askDeenFabIcon: {
    alignItems: "center",
    borderRadius: 14,
    height: 28,
    justifyContent: "center",
    width: 28,
  },
  container: {
    flex: 1,
  },
  header: {
    left: 0,
    paddingBottom: HEADER_BOTTOM_PADDING,
    paddingHorizontal: HEADER_HORIZONTAL_PADDING,
    position: "absolute",
    right: 0,
    top: 0,
    zIndex: 10,
  },
  drawerLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
  },
  headerClip: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  headerFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -24,
    height: 24,
  },
  headerContent: {
    alignItems: "center",
    flexDirection: "row",
    height: HEADER_HEIGHT,
    width: "100%",
  },
  headerSide: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    width: 64,
  },
  // Round compose button, in the manner of ChatGPT's mobile header.
  newChatButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
  },
  headerSideRight: {
    justifyContent: "flex-end",
  },
  headerCenter: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
  },
  headerLogo: {
    height: 22,
    width: 22,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "600",
    letterSpacing: -0.3,
  },
  inputContainer: {
    borderTopWidth: 0,
  },
  keyboardAvoid: {
    flex: 1,
  },
  loadingBox: {
    borderRadius: 16,
    borderWidth: 1,
    maxWidth: "85%",
    padding: 12,
  },
  loadingContainer: {
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  messageRail: {
    alignSelf: "center",
    width: "100%",
  },
  messagesList: {
    flexGrow: 1,
  },
  modalCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  modalOptionLabel: {
    fontSize: 16,
    fontWeight: "500",
  },
  modalOptionRow: {
    alignItems: "center",
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  modalOptions: {
    gap: 6,
  },
  modalOverlay: {
    backgroundColor: "rgba(0,0,0,0.35)",
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalTitle: {
    marginBottom: 10,
  },
  langDropdownWrapper: {
    width: "100%",
    paddingHorizontal: 16,
    marginBottom: 4,
    zIndex: 10,
  },
  langDropdownTrigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  langDropdownValue: {
    flex: 1,
    fontSize: 14,
  },
  langDropdownList: {
    marginTop: 4,
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
  },
  langDropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  langDropdownItemText: {
    flex: 1,
  },
  langDropdownNative: {
    fontSize: 14,
    fontWeight: "500",
  },
  langDropdownEnglish: {
    fontSize: 12,
    marginTop: 1,
  },
});
