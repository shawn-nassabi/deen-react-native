/**
 * ChatHistoryDrawer - Animated slide-in side panel for browsing saved chat history.
 * Slides in from the left. Auth-gated: shows sign-in prompt if unauthenticated.
 */

import React, { useEffect, useRef, useCallback, useState } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  Dimensions,
  I18nManager,
  Modal,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import PlatformBlurView from "@/components/ui/PlatformBlurView";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedText } from "@/components/themed-text";
import SavedBooksButton from "@/components/ui/SavedBooksButton";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { dateLocale } from "@/utils/dateLocale";
import type { LanguageCode } from "@/utils/languageConfig";
import {
  fetchSavedChats,
  type SavedChatListItem,
} from "@/utils/api";

const DRAWER_MAX_WIDTH = 320;
const { width: SCREEN_WIDTH } = Dimensions.get("window");
const DRAWER_WIDTH = Math.min(SCREEN_WIDTH * 0.82, DRAWER_MAX_WIDTH);

function formatRelativeTime(dateStr: string, t: TFunction, languageCode: LanguageCode): string {
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return t("chat.justNow");
    if (diffMins < 60) return t("chat.minutesAgo", { count: diffMins });
    if (diffHours < 24) return t("chat.hoursAgo", { count: diffHours });
    if (diffDays === 1) return t("chat.yesterday");
    if (diffDays < 7) return t("chat.daysAgo", { count: diffDays });

    return date.toLocaleDateString(dateLocale(languageCode), { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelectChat: (sessionId: string) => void;
  onNewChat: () => void;
  activeSessionId: string | null;
  isAuthenticated: boolean;
  isLoadingChat: boolean;
  presentation?: "overlay" | "inline";
  showNewChatButton?: boolean;
  subtitle?: string;
  title?: string;
  topOffset?: number;
};

export default function ChatHistoryDrawer({
  visible,
  onClose,
  onSelectChat,
  onNewChat,
  activeSessionId,
  isAuthenticated,
  isLoadingChat,
  presentation = "overlay",
  showNewChatButton = true,
  subtitle,
  title,
  topOffset = 0,
}: Props) {
  const { t } = useTranslation();
  const colorScheme = useColorScheme();
  const deen = useDeenTheme();
  // Deen palette mapped onto the names this drawer already uses.
  const colors = {
    primary: deen.accent,
    border: deen.border,
    text: deen.text,
    muted: deen.textMuted,
    textSecondary: deen.textSecondary,
    panel: deen.bg,
    panel2: deen.surfaceRaised,
  };
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isRTL, languageCode } = useLanguagePreference();

  // The drawer opens on the right in RTL languages. "start" is already the right
  // once the native layout is RTL, but not on web or before the restart.
  const opensAtStart = isRTL === Boolean(I18nManager.isRTL);

  const translateX = useRef(new Animated.Value(isRTL ? DRAWER_WIDTH : -DRAWER_WIDTH)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  // Keep translateX parked at the correct off-screen position when isRTL changes
  // (e.g., during an in-session language switch before the required restart).
  useEffect(() => {
    if (!visible) {
      translateX.setValue(isRTL ? DRAWER_WIDTH : -DRAWER_WIDTH);
    }
  }, [isRTL, visible, translateX]);

  const [chats, setChats] = useState<SavedChatListItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const loadChats = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    setHasError(false);
    try {
      const result = await fetchSavedChats(50, 0);
      setChats(result?.items ?? []);
    } catch {
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  // Animate open/close and load data when opened
  useEffect(() => {
    if (visible) {
      setIsVisible(true);
      Animated.parallel([
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
          damping: 22,
          stiffness: 200,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
      loadChats();
    } else {
      Animated.parallel([
        Animated.spring(translateX, {
          toValue: isRTL ? DRAWER_WIDTH : -DRAWER_WIDTH,
          useNativeDriver: true,
          damping: 22,
          stiffness: 200,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setIsVisible(false);
      });
    }
  }, [visible, isRTL, loadChats, translateX, overlayOpacity]);

  const handleSelectChat = useCallback(
    (sessionId: string) => {
      if (isLoadingChat) return;
      onSelectChat(sessionId);
    },
    [isLoadingChat, onSelectChat]
  );

  const handleNewChat = useCallback(() => {
    onNewChat();
    onClose();
  }, [onNewChat, onClose]);

  const handleSupport = useCallback(() => {
    onClose();
    router.push("/vision");
  }, [onClose, router]);

  const renderItem = useCallback(
    ({ item }: { item: SavedChatListItem }) => {
      const isActive = item.session_id === activeSessionId;
      return (
        <TouchableOpacity
          activeOpacity={0.7}
          disabled={isLoadingChat}
          onPress={() => handleSelectChat(item.session_id)}
          style={[
            styles.chatItem,
            {
              backgroundColor: isActive ? colors.primary + "14" : "transparent",
              borderColor: isActive ? colors.primary + "40" : "transparent",
            },
          ]}
        >
          <View style={styles.chatItemContent}>
            <ThemedText
              numberOfLines={1}
              style={[
                styles.chatItemTitle,
                { color: isActive ? colors.primary : colors.text },
              ]}
            >
              {item.title || t("chat.untitledChat")}
            </ThemedText>
            <View style={styles.chatItemMeta}>
              <ThemedText style={[styles.chatItemTime, { color: colors.muted }]}>
                {formatRelativeTime(item.last_message_at, t, languageCode)}
              </ThemedText>
            </View>
          </View>
          {isActive && (
            <View
              style={[styles.activeIndicator, { backgroundColor: colors.primary }]}
            />
          )}
        </TouchableOpacity>
      );
    },
    [activeSessionId, colors, handleSelectChat, isLoadingChat, languageCode, t]
  );

  const renderListContent = () => {
    if (!isAuthenticated) {
      return (
        <View style={styles.centeredState}>
          <Ionicons name="lock-closed-outline" size={36} color={colors.muted} />
          <ThemedText style={[styles.stateText, { color: colors.textSecondary }]}>
            {t("chat.signInForHistory")}
          </ThemedText>
        </View>
      );
    }

    if (isLoading) {
      return (
        <View style={styles.centeredState}>
          <ActivityIndicator color={colors.primary} />
        </View>
      );
    }

    if (hasError) {
      return (
        <View style={styles.centeredState}>
          <Ionicons name="cloud-offline-outline" size={36} color={colors.muted} />
          <ThemedText style={[styles.stateText, { color: colors.textSecondary }]}>
            {t("chat.failedToLoadHistory")}
          </ThemedText>
          <TouchableOpacity
            style={[styles.retryButton, { borderColor: colors.border }]}
            onPress={loadChats}
            activeOpacity={0.7}
          >
            <ThemedText style={[styles.retryText, { color: colors.primary }]}>
              {t("chat.retry")}
            </ThemedText>
          </TouchableOpacity>
        </View>
      );
    }

    if (chats.length === 0) {
      return (
        <View style={styles.centeredState}>
          <Ionicons name="chatbubble-outline" size={36} color={colors.muted} />
          <ThemedText style={[styles.stateText, { color: colors.textSecondary }]}>
            {t("chat.noSavedChats")}
          </ThemedText>
          <ThemedText style={[styles.stateSubText, { color: colors.muted }]}>
            {t("chat.noSavedChatsHint")}
          </ThemedText>
        </View>
      );
    }

    return (
      <FlatList
        data={chats}
        renderItem={renderItem}
        keyExtractor={(item) => item.session_id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    );
  };

  if (!isVisible) return null;

  const isInline = presentation === "inline";
  const drawerBackground = colorScheme === "dark" ? colors.panel : colors.panel;
  const blurIntensity = Platform.OS === "android" ? 120 : 70;

  const content = (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Backdrop overlay */}
      {!isInline ? (
        <Animated.View
          style={[styles.overlay, { opacity: overlayOpacity }]}
          pointerEvents={visible ? "auto" : "none"}
        >
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={onClose}
          />
        </Animated.View>
      ) : null}

      {/* Drawer panel */}
      <Animated.View
        style={[
          styles.drawer,
          isInline && styles.inlineDrawer,
          opensAtStart ? styles.drawerStart : styles.drawerEnd,
          {
            width: DRAWER_WIDTH,
            transform: [{ translateX }],
            paddingTop: isInline ? 12 : insets.top + 12,
            paddingBottom: insets.bottom + 16,
            top: isInline ? topOffset : 0,
          },
        ]}
        pointerEvents={visible ? "auto" : "none"}
      >
        <PlatformBlurView
          intensity={blurIntensity}
          tint={colorScheme === "dark" ? "dark" : "light"}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: drawerBackground + "F2" },
          ]}
        />

        {/* Drawer content above blur */}
        <View style={styles.drawerInner}>
          {/* Header */}
          <View style={[styles.drawerHeader, { borderBottomColor: colors.border }]}>
            <View style={styles.drawerTitleBlock}>
              <ThemedText type="subtitle" style={styles.drawerTitle}>
                {title ?? t("chat.history")}
              </ThemedText>
              {subtitle ? (
                <ThemedText
                  style={[styles.drawerSubtitle, { color: colors.textSecondary }]}
                >
                  {subtitle}
                </ThemedText>
              ) : null}
            </View>
            <View style={styles.headerActions}>
              {!isInline ? <SavedBooksButton onAskAbout={onClose} /> : null}
              <TouchableOpacity
                hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
                onPress={onClose}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t("common.close")}
              >
                <Ionicons name="close" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Support Deen, matching the Home sidebar */}
          {!isInline ? (
            <TouchableOpacity
              style={[styles.supportButton, { backgroundColor: deen.accent, shadowColor: deen.accent }]}
              onPress={handleSupport}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={t("sidebar.supportDeen")}
              accessibilityHint={t("sidebar.supportDeenHint")}
            >
              <Ionicons name="heart" size={18} color={deen.accentText} />
              <ThemedText style={[styles.supportText, { color: deen.accentText }]}>
                {t("sidebar.supportDeen")}
              </ThemedText>
            </TouchableOpacity>
          ) : null}

          {/* Saved chats list or states */}
          <View style={styles.listWrapper}>{renderListContent()}</View>

          {/* New chat: pinned to the bottom, within thumb reach */}
          {showNewChatButton ? (
            <TouchableOpacity
              style={[
                styles.newChatRow,
                {
                  backgroundColor: deen.scheme === "dark" ? "rgba(67,245,188,0.16)" : "#D5EFE3",
                  shadowColor: deen.accent,
                },
              ]}
              onPress={handleNewChat}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={t("chat.newChatFull")}
            >
              <Ionicons name="create-outline" size={17} color={deen.scheme === "dark" ? deen.accent : "#145C42"} />
              <ThemedText style={[styles.newChatRowText, { color: deen.scheme === "dark" ? deen.accent : "#145C42" }]}>
                {t("chat.newChatFull")}
              </ThemedText>
            </TouchableOpacity>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );

  // Inline (web) stays in the layout. The overlay drawer goes in a Modal so it
  // draws above the floating tab bar, the way HomeSidebar does.
  if (isInline) return content;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {content}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  drawer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    overflow: "hidden",
  },
  drawerStart: {
    start: 0,
    borderEndWidth: 1,
    borderEndColor: "rgba(0,0,0,0.08)",
  },
  inlineDrawer: {
    zIndex: 12,
  },
  drawerEnd: {
    end: 0,
    borderStartWidth: 1,
    borderStartColor: "rgba(0,0,0,0.08)",
  },
  drawerInner: {
    flex: 1,
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  drawerTitleBlock: {
    flex: 1,
    gap: 4,
    paddingRight: 12,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  supportButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 46,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 23,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 3,
  },
  supportText: {
    fontSize: 15,
    fontWeight: "600",
  },
  drawerTitle: {
    fontSize: 17,
  },
  drawerSubtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  newChatRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    // Compact pill in the bottom-right corner.
    alignSelf: "flex-end",
    height: 44,
    paddingHorizontal: 16,
    marginRight: 16,
    marginTop: 10,
    borderRadius: 22,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 3,
  },
  newChatRowText: {
    fontSize: 15,
    fontWeight: "600",
  },
  listWrapper: {
    flex: 1,
    marginTop: 6,
  },
  listContent: {
    paddingHorizontal: 10,
    paddingBottom: 16,
    gap: 4,
  },
  chatItem: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 8,
  },
  chatItemContent: {
    flex: 1,
    gap: 4,
  },
  chatItemTitle: {
    fontSize: 14,
    fontWeight: "500",
  },
  chatItemMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  chatItemTime: {
    fontSize: 12,
  },
  messageBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  messageBadgeText: {
    fontSize: 11,
    fontWeight: "500",
  },
  activeIndicator: {
    width: 3,
    height: 20,
    borderRadius: 2,
    marginLeft: 6,
  },
  centeredState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 10,
  },
  stateText: {
    fontSize: 14,
    textAlign: "center",
    fontWeight: "500",
  },
  stateSubText: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  retryText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
