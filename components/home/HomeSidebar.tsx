/**
 * HomeSidebar — left drawer opened from the Home screen's menu button.
 *
 * Holds a Saved Books icon, chat search, a Support Deen button and the
 * Past Chats list. Closes via its close control, a backdrop tap, Escape (web /
 * hardware keyboard via Modal onRequestClose), Android back, or the VoiceOver
 * escape gesture. Focus is moved into the drawer on open; Home restores focus
 * to its menu button in `onDismissed`.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import type { TFunction } from "i18next";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  findNodeHandle,
  I18nManager,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import DeenWordmark from "@/components/home/DeenWordmark";
import SavedBooksButton from "@/components/ui/SavedBooksButton";
import PressableScale from "@/components/ui/PressableScale";
import AtmosphereBackground from "@/components/atmosphere/AtmosphereBackground";
import { DeenRadii as R, DeenType as T, type DeenTheme } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { useAuth } from "@/hooks/useAuth";
import { fetchSavedChats, type SavedChatListItem } from "@/utils/api";
import { dateLocale } from "@/utils/dateLocale";
import type { LanguageCode } from "@/utils/languageConfig";
import { requestNewChat, setPendingChatSession } from "@/utils/pendingChatPrompt";
import { startTextAlign } from "@/utils/textAlign";

export interface HomeSidebarProps {
  visible: boolean;
  /** Request to close (close control, backdrop tap, Escape, Android back). */
  onClose: () => void;
  /** Fires after the close animation finishes — Home restores focus here. */
  onDismissed?: () => void;
}

type ChatsState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; items: SavedChatListItem[] };

const OPEN_MS = 240;
const CLOSE_MS = 200;
const MAX_DRAWER_WIDTH = 360;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function formatChatDate(dateStr: string, t: TFunction, languageCode: LanguageCode): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
  if (days <= 0) return t("sidebar.today");
  if (days === 1) return t("chat.yesterday");
  if (days < 7) return t("library.daysAgo", { count: days });
  const weeks = Math.floor(days / 7);
  if (weeks <= 5) return t("sidebar.weeksAgo", { count: weeks });
  return date.toLocaleDateString(dateLocale(languageCode), { month: "short", day: "numeric" });
}

/** Dark green ink on the light-green New chat pill (≥4.5:1). */
function newChatInk(t: DeenTheme) {
  return t.scheme === "dark" ? t.accent : "#145C42";
}

export default function HomeSidebar({
  visible,
  onClose,
  onDismissed,
}: HomeSidebarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { status: authStatus } = useAuth();
  const { t } = useTranslation();
  const { languageCode, isRTL } = useLanguagePreference();
  const isSignedIn = authStatus === "signedIn";

  const theme = useDeenTheme();
  const styles = useMemo(() => makeStyles(theme, startTextAlign(isRTL)), [theme, isRTL]);
  const drawerWidth = Math.min(Math.round(width * 0.8), MAX_DRAWER_WIDTH);

  const [mounted, setMounted] = useState(visible);
  const [query, setQuery] = useState("");
  const [chats, setChats] = useState<ChatsState>({ kind: "idle" });
  const progress = useSharedValue(0);
  const closeButtonRef = useRef<View>(null);
  const pendingNavRef = useRef<(() => void) | null>(null);
  const requestRef = useRef(0);

  // ---- Open / close animation ----

  const handleHidden = useCallback(() => {
    setMounted(false);
    setQuery("");
    const nav = pendingNavRef.current;
    pendingNavRef.current = null;
    onDismissed?.();
    nav?.();
  }, [onDismissed]);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.value = withTiming(1, {
        duration: OPEN_MS,
        easing: Easing.out(Easing.cubic),
      });
      const timer = setTimeout(() => {
        const node = closeButtonRef.current;
        if (!node) return;
        if (Platform.OS === "web") {
          (node as unknown as { focus?: () => void }).focus?.();
        } else {
          const handle = findNodeHandle(node);
          if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
        }
      }, OPEN_MS + 20);
      return () => clearTimeout(timer);
    }

    if (mounted) {
      progress.value = withTiming(
        0,
        { duration: CLOSE_MS, easing: Easing.out(Easing.cubic) },
        (finished) => {
          if (finished) scheduleOnRN(handleHidden);
        }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  // In an RTL layout the panel sits on the right, so it hides past that edge.
  const hiddenX = I18nManager.isRTL ? drawerWidth : -drawerWidth;
  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - progress.value) * hiddenX }],
  }));

  // ---- Past chats ----

  const loadChats = useCallback(async () => {
    const requestId = ++requestRef.current;
    setChats({ kind: "loading" });
    try {
      const response = await fetchSavedChats(50);
      if (requestId !== requestRef.current) return;
      setChats({ kind: "ready", items: response?.items ?? [] });
    } catch {
      if (requestId === requestRef.current) setChats({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    if (visible && isSignedIn) loadChats();
  }, [visible, isSignedIn, loadChats]);

  const trimmedQuery = query.trim();
  const filteredChats = useMemo(() => {
    if (chats.kind !== "ready") return [];
    const needle = trimmedQuery.toLowerCase();
    if (!needle) return chats.items;
    return chats.items.filter((item) =>
      (item.title || "").toLowerCase().includes(needle)
    );
  }, [chats, trimmedQuery]);

  // ---- Actions ----

  /** Close the drawer, then navigate once it has finished animating out. */
  const closeThen = useCallback(
    (navigate: () => void) => {
      pendingNavRef.current = navigate;
      onClose();
    },
    [onClose]
  );

  const handleOpenChat = (sessionId: string) => {
    setPendingChatSession(sessionId);
    closeThen(() => router.push("/chat"));
  };

  const handleNewChat = () => {
    requestNewChat();
    closeThen(() => router.push("/chat"));
  };

  const handleSupport = () => closeThen(() => router.push("/vision"));

  if (!mounted) return null;


  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
          <PressableScale
            style={[StyleSheet.absoluteFill, styles.backdrop]}
            scaleTo={1}
            pressedOpacity={1}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("sidebar.closeMenu")}
            focusable={false}
          />
        </Animated.View>

        <Animated.View
          style={[styles.panel, { width: drawerWidth }, panelStyle]}
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          accessibilityLabel={t("sidebar.menu")}
        >
          <AtmosphereBackground variant="quiet" />
          <ScrollView
            contentContainerStyle={[
              styles.content,
              { paddingTop: insets.top + 6, paddingBottom: 16 },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <DeenWordmark size={34} color={theme.logo} />
              <View style={styles.headerActions}>
              <SavedBooksButton />
              <PressableScale
                ref={closeButtonRef}
                onPress={onClose}
                style={styles.closeButton}
                scaleTo={0.9}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={t("sidebar.closeMenu")}
              >
                <Ionicons name="close" size={24} color={theme.textSecondary} />
              </PressableScale>
              </View>
            </View>

            {/* Chat search */}
            <View style={styles.search}>
              <Ionicons name="search" size={17} color={theme.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t("sidebar.searchChats")}
                placeholderTextColor={theme.textMuted}
                selectionColor={theme.accent}
                keyboardAppearance={theme.scheme}
                style={[styles.searchInput, { textAlign: isRTL ? "right" : "left" }]}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
                accessibilityLabel={t("sidebar.searchChats")}
              />
              {query.length > 0 && (
                <PressableScale
                  onPress={() => setQuery("")}
                  style={styles.clearButton}
                  scaleTo={0.88}
                  accessibilityRole="button"
                  accessibilityLabel={t("sidebar.clearSearch")}
                >
                  <Ionicons name="close-circle" size={18} color={theme.textMuted} />
                </PressableScale>
              )}
            </View>

            {/* Support: its own call to action */}
            <PressableScale
              onPress={handleSupport}
              style={styles.supportButton}
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel={t("sidebar.supportDeen")}
              accessibilityHint={t("sidebar.supportDeenHint")}
            >
              <Ionicons name="heart" size={18} color={theme.accentText} />
              <Text style={styles.supportText}>{t("sidebar.supportDeen")}</Text>
            </PressableScale>

            {/* Past chats */}
            <Text style={styles.sectionLabel} accessibilityRole="header">
              {t("sidebar.recentChats")}
            </Text>
            <View>{renderChats()}</View>
          </ScrollView>

          {/* New chat: pinned to the bottom, within thumb reach */}
          <View style={[styles.newChatDock, { paddingBottom: insets.bottom + 12 }]}>
            <PressableScale
              onPress={handleNewChat}
              style={styles.newChatButton}
              scaleTo={0.97}
              accessibilityRole="button"
              accessibilityLabel={t("sidebar.newChat")}
              accessibilityHint={t("sidebar.newChatHint")}
            >
              <Ionicons name="create-outline" size={17} color={newChatInk(theme)} />
              <Text style={styles.newChatText}>{t("sidebar.newChat")}</Text>
            </PressableScale>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );

  function renderChats() {
    if (!isSignedIn) {
      return <Text style={styles.stateText}>{t("sidebar.signIn")}</Text>;
    }
    if (chats.kind === "loading" || chats.kind === "idle") {
      return (
        <View style={styles.stateRow}>
          <ActivityIndicator color={theme.accent} />
          <Text style={styles.stateText}>{t("sidebar.loadingChats")}</Text>
        </View>
      );
    }
    if (chats.kind === "error") {
      return (
        <View>
          <Text style={styles.stateText}>{t("sidebar.loadFailed")}</Text>
          <PressableScale
            onPress={loadChats}
            style={styles.retryButton}
            accessibilityRole="button"
            accessibilityLabel={t("sidebar.retryLabel")}
          >
            <Text style={styles.retryText}>{t("homeScreen.tryAgain")}</Text>
          </PressableScale>
        </View>
      );
    }
    if (chats.items.length === 0) {
      return <Text style={styles.stateText}>{t("sidebar.noChats")}</Text>;
    }
    if (filteredChats.length === 0) {
      return <Text style={styles.stateText}>{t("sidebar.noMatches", { query: trimmedQuery })}</Text>;
    }
    return filteredChats.map((item) => {
      const title = item.title?.trim() || t("sidebar.untitledChat");
      const dateLabel = formatChatDate(item.last_message_at || item.updated_at, t, languageCode);
      return (
        <PressableScale
          key={item.session_id}
          onPress={() => handleOpenChat(item.session_id)}
          style={styles.chatRow}
          scaleTo={0.98}
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${dateLabel}`}
          accessibilityHint={t("sidebar.openChatHint")}
        >
          <Text style={styles.chatTitle} numberOfLines={1}>
            {title}
          </Text>
          {!!dateLabel && <Text style={styles.chatDate}>{dateLabel}</Text>}
        </PressableScale>
      );
    });
  }
}

function makeStyles(t: DeenTheme, textAlign: "left" | "right") {
  return StyleSheet.create({
    root: { flex: 1 },
    backdrop: { backgroundColor: t.scheme === "dark" ? "rgba(0,0,0,0.55)" : "rgba(6,30,22,0.28)" },
    panel: {
      position: "absolute",
      top: 0,
      bottom: 0,
      left: 0,
      overflow: "hidden",
      backgroundColor: t.bg,
      borderEndWidth: StyleSheet.hairlineWidth,
      borderEndColor: t.border,
      shadowColor: "#000",
      shadowOffset: { width: 6, height: 0 },
      shadowOpacity: 0.3,
      shadowRadius: 20,
      elevation: 12,
    },
    content: { paddingHorizontal: 18, gap: 14 },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 6,
    },
    closeButton: {
      width: 40,
      height: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 20,
      marginRight: -8,
    },
    search: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 42,
      borderRadius: 14,
      backgroundColor: t.surfaceRaised,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.border,
      paddingLeft: 12,
      paddingRight: 4,
      gap: 8,
    },
    searchInput: { flex: 1, ...T.body, fontSize: 15, color: t.text, paddingVertical: 9 },
    clearButton: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 18,
    },
    group: {
      borderRadius: R.card - 2,
      backgroundColor: t.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.border,
      overflow: "hidden",
    },
    headerActions: { flexDirection: "row", alignItems: "center", gap: 6, zIndex: 5 },
    newChatDock: {
      paddingHorizontal: 16,
      paddingTop: 10,
      alignItems: "flex-end",
    },
    // Compact light-green pill in the bottom-right corner.
    newChatButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: 44,
      paddingHorizontal: 16,
      borderRadius: 22,
      backgroundColor: t.scheme === "dark" ? "rgba(67,245,188,0.16)" : "#D5EFE3",
      shadowColor: t.accent,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.18,
      shadowRadius: 10,
    },
    newChatText: { ...T.label, fontSize: 15, color: newChatInk(t) },
    supportButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 50,
      marginTop: 12,
      borderRadius: 25,
      backgroundColor: t.accent,
      shadowColor: t.accent,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: t.scheme === "dark" ? 0.25 : 0.35,
      shadowRadius: 12,
    },
    supportText: { ...T.label, fontSize: 16, color: t.accentText },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    rowText: { flex: 1, minWidth: 0 },
    rowTitle: { ...T.bodyMedium, color: t.text },
    rowMeta: { ...T.meta, fontSize: 13, color: t.textMuted, marginTop: 2 },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: t.border,
      marginLeft: 45,
    },
    track: {
      marginTop: 8,
      height: 3,
      borderRadius: 2,
      backgroundColor: t.surfaceRaised,
      overflow: "hidden",
    },
    fill: { height: "100%", borderRadius: 2, backgroundColor: t.accent },
    soonPill: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: R.pill,
      backgroundColor: t.surfaceRaised,
    },
    soonText: { fontSize: 12, fontWeight: "500", color: t.textMuted },
    sectionLabel: { ...T.meta, textAlign, fontWeight: "600", color: t.textSecondary, marginTop: 10, marginBottom: -4 },
    chatRow: {
      paddingVertical: 10,
      paddingHorizontal: 2,
      borderRadius: 10,
    },
    chatTitle: { ...T.body, textAlign, fontSize: 15, color: t.text },
    chatDate: { ...T.meta, textAlign, fontSize: 12.5, color: t.textMuted, marginTop: 2 },
    stateRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
    stateText: { ...T.body, textAlign, fontSize: 14.5, lineHeight: 20, color: t.textSecondary, paddingVertical: 8 },
    retryButton: {
      alignSelf: "flex-start",
      minHeight: 40,
      justifyContent: "center",
      paddingHorizontal: 16,
      borderRadius: R.pill,
      backgroundColor: t.accentSoft,
      marginTop: 4,
    },
    retryText: { ...T.label, fontSize: 14, color: t.accent },
  });
}
