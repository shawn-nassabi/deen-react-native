/**
 * HomeSidebar — left drawer opened from the Home screen's menu button.
 *
 * Holds chat search, Support Deen, Saved Books, Hikmah Tree progress and the
 * Past Chats list. Closes via its close control, a backdrop tap, Escape (web /
 * hardware keyboard via Modal onRequestClose), Android back, or the VoiceOver
 * escape gesture. Focus is moved into the drawer on open; Home restores focus
 * to its menu button in `onDismissed`.
 */

import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  findNodeHandle,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import DeenWordmark from "@/components/home/DeenWordmark";
import PressableScale from "@/components/ui/PressableScale";
import AtmosphereBackground from "@/components/atmosphere/AtmosphereBackground";
import { DeenRadii as R, DeenType as T, type DeenTheme } from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import type { LearningProgress } from "@/hooks/useLearningProgress";
import { useAuth } from "@/hooks/useAuth";
import { fetchSavedChats, type SavedChatListItem } from "@/utils/api";
import { setPendingChatSession } from "@/utils/pendingChatPrompt";

export interface HomeSidebarProps {
  visible: boolean;
  /** Request to close (close control, backdrop tap, Escape, Android back). */
  onClose: () => void;
  /** Fires after the close animation finishes — Home restores focus here. */
  onDismissed?: () => void;
  /** Shared progress from useLearningProgress (same object Home renders). */
  learning: LearningProgress;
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

function formatChatDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks === 1) return "1 week ago";
  if (weeks <= 5) return `${weeks} weeks ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getLearningLine(learning: LearningProgress): string {
  if (learning.status === "loading") return "Loading your progress…";
  if (learning.status === "error") return "Progress unavailable right now";
  if (learning.status === "empty" || !learning.tree) {
    return "Start your learning journey";
  }
  const percentText = `${learning.percent}% complete`;
  return learning.level ? `Level ${learning.level} · ${percentText}` : percentText;
}

export default function HomeSidebar({
  visible,
  onClose,
  onDismissed,
  learning,
}: HomeSidebarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { status: authStatus } = useAuth();
  const isSignedIn = authStatus === "signedIn";

  const theme = useDeenTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const drawerWidth = Math.min(Math.round(width * 0.8), MAX_DRAWER_WIDTH);

  const [mounted, setMounted] = useState(visible);
  const [query, setQuery] = useState("");
  const [chats, setChats] = useState<ChatsState>({ kind: "idle" });
  const [savedBooksNote, setSavedBooksNote] = useState(false);
  const progress = useSharedValue(0);
  const closeButtonRef = useRef<View>(null);
  const pendingNavRef = useRef<(() => void) | null>(null);
  const requestRef = useRef(0);

  // ---- Open / close animation ----

  const handleHidden = useCallback(() => {
    setMounted(false);
    setQuery("");
    setSavedBooksNote(false);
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

  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.value - 1) * drawerWidth }],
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

  const handleSupport = () => closeThen(() => router.push("/vision"));

  const handleHikmah = () =>
    closeThen(() => router.push(learning.resumeHref as never));

  if (!mounted) return null;

  const learningReady = learning.status === "ready" && !!learning.tree;
  const percent = learningReady ? Math.min(Math.max(learning.percent, 0), 100) : 0;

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
            accessibilityLabel="Close menu"
            focusable={false}
          />
        </Animated.View>

        <Animated.View
          style={[styles.panel, { width: drawerWidth }, panelStyle]}
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          accessibilityLabel="Menu"
        >
          <AtmosphereBackground variant="quiet" />
          <ScrollView
            contentContainerStyle={[
              styles.content,
              { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 28 },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <DeenWordmark size={34} color={theme.logo} />
              <PressableScale
                ref={closeButtonRef}
                onPress={onClose}
                style={styles.closeButton}
                scaleTo={0.9}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Close menu"
              >
                <Ionicons name="close" size={24} color={theme.textSecondary} />
              </PressableScale>
            </View>

            {/* Chat search */}
            <View style={styles.search}>
              <Ionicons name="search" size={17} color={theme.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search chats"
                placeholderTextColor={theme.textMuted}
                selectionColor={theme.accent}
                keyboardAppearance={theme.scheme}
                style={styles.searchInput}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
                accessibilityLabel="Search chats"
              />
              {query.length > 0 && (
                <PressableScale
                  onPress={() => setQuery("")}
                  style={styles.clearButton}
                  scaleTo={0.88}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                >
                  <Ionicons name="close-circle" size={18} color={theme.textMuted} />
                </PressableScale>
              )}
            </View>

            {/* Hikmah progress, Saved Books and Support as one quiet group */}
            <View style={styles.group}>
              <PressableScale
                onPress={handleHikmah}
                style={styles.row}
                scaleTo={0.98}
                accessibilityRole="button"
                accessibilityLabel={`Hikmah Tree. ${getLearningLine(learning)}`}
                accessibilityHint="Resumes your learning"
              >
                <Ionicons name="leaf-outline" size={19} color={theme.accent} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>Hikmah Tree</Text>
                  <Text style={styles.rowMeta}>{getLearningLine(learning)}</Text>
                  {learningReady && percent > 0 && (
                    <View
                      style={styles.track}
                      accessibilityRole="progressbar"
                      accessibilityValue={{ min: 0, max: 100, now: percent }}
                    >
                      <View style={[styles.fill, { width: `${percent}%` }]} />
                    </View>
                  )}
                </View>
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </PressableScale>

              <View style={styles.divider} />

              {/* Saved Books: no saved-books feature exists yet */}
              <PressableScale
                onPress={() => setSavedBooksNote(true)}
                style={styles.row}
                scaleTo={0.98}
                accessibilityRole="button"
                accessibilityLabel="Saved Books, coming soon"
                accessibilityState={{ disabled: true }}
              >
                <Ionicons name="bookmark-outline" size={19} color={theme.textSecondary} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>Saved Books</Text>
                  <Text style={styles.rowMeta} accessibilityLiveRegion="polite">
                    {savedBooksNote ? "Saving books is coming soon." : "Your saved references"}
                  </Text>
                </View>
                <View style={styles.soonPill}>
                  <Text style={styles.soonText}>Soon</Text>
                </View>
              </PressableScale>

              <View style={styles.divider} />

              <PressableScale
                onPress={handleSupport}
                style={styles.row}
                scaleTo={0.98}
                accessibilityRole="button"
                accessibilityLabel="Support Deen"
                accessibilityHint="Opens the donation page"
              >
                <Ionicons name="heart-outline" size={19} color={theme.textSecondary} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>Support Deen</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={theme.textMuted} />
              </PressableScale>
            </View>

            {/* Past chats */}
            <Text style={styles.sectionLabel} accessibilityRole="header">
              Recent chats
            </Text>
            <View>{renderChats()}</View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );

  function renderChats() {
    if (!isSignedIn) {
      return <Text style={styles.stateText}>Sign in to see your past chats.</Text>;
    }
    if (chats.kind === "loading" || chats.kind === "idle") {
      return (
        <View style={styles.stateRow}>
          <ActivityIndicator color={theme.accent} />
          <Text style={styles.stateText}>Loading chats…</Text>
        </View>
      );
    }
    if (chats.kind === "error") {
      return (
        <View>
          <Text style={styles.stateText}>Couldn’t load your chats.</Text>
          <PressableScale
            onPress={loadChats}
            style={styles.retryButton}
            accessibilityRole="button"
            accessibilityLabel="Retry loading chats"
          >
            <Text style={styles.retryText}>Try again</Text>
          </PressableScale>
        </View>
      );
    }
    if (chats.items.length === 0) {
      return <Text style={styles.stateText}>No chats yet. Ask Deen a question to start one.</Text>;
    }
    if (filteredChats.length === 0) {
      return <Text style={styles.stateText}>No chats match “{trimmedQuery}”</Text>;
    }
    return filteredChats.map((item) => {
      const title = item.title?.trim() || "Untitled chat";
      const dateLabel = formatChatDate(item.last_message_at || item.updated_at);
      return (
        <PressableScale
          key={item.session_id}
          onPress={() => handleOpenChat(item.session_id)}
          style={styles.chatRow}
          scaleTo={0.98}
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${dateLabel}`}
          accessibilityHint="Opens this chat"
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

function makeStyles(t: DeenTheme) {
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
      borderRightWidth: StyleSheet.hairlineWidth,
      borderRightColor: t.border,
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
    sectionLabel: { ...T.meta, fontWeight: "600", color: t.textSecondary, marginTop: 10, marginBottom: -4 },
    chatRow: {
      paddingVertical: 10,
      paddingHorizontal: 2,
      borderRadius: 10,
    },
    chatTitle: { ...T.body, fontSize: 15, color: t.text },
    chatDate: { ...T.meta, fontSize: 12.5, color: t.textMuted, marginTop: 2 },
    stateRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
    stateText: { ...T.body, fontSize: 14.5, lineHeight: 20, color: t.textSecondary, paddingVertical: 8 },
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
