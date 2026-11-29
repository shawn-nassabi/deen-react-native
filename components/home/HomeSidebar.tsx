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
import { HomeColors, HomeRadii } from "@/constants/homeDesign";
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

  const drawerWidth = Math.min(Math.round(width * 0.75), MAX_DRAWER_WIDTH);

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
          <ScrollView
            contentContainerStyle={[
              styles.content,
              {
                paddingTop: insets.top + 6,
                paddingBottom: insets.bottom + 28,
              },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <DeenWordmark size={40} />
              <PressableScale
                ref={closeButtonRef}
                onPress={onClose}
                style={styles.closeButton}
                scaleTo={0.9}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Close menu"
              >
                <Ionicons name="menu" size={30} color={HomeColors.menuIcon} />
              </PressableScale>
            </View>

            {/* Chat search */}
            <View style={styles.search}>
              <Ionicons name="search" size={19} color={HomeColors.inkSoft} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search chats..."
                placeholderTextColor={HomeColors.muted}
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
                  <Ionicons name="close-circle" size={20} color={HomeColors.muted} />
                </PressableScale>
              )}
            </View>

            {/* Support Deen */}
            <PressableScale
              onPress={handleSupport}
              style={styles.supportButton}
              accessibilityRole="button"
              accessibilityLabel="Support Deen"
              accessibilityHint="Opens the donation page"
            >
              <Ionicons name="heart-outline" size={22} color={HomeColors.green} />
              <Text style={styles.supportText}>Support Deen</Text>
            </PressableScale>

            {/* Saved Books — no saved-books feature exists yet */}
            <PressableScale
              onPress={() => setSavedBooksNote(true)}
              style={[styles.card, styles.savedCard]}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel="Saved Books, coming soon"
              accessibilityState={{ disabled: true }}
            >
              <View style={styles.savedRow}>
                <View style={[styles.iconChip, styles.savedChip]}>
                  <Ionicons name="bookmark-outline" size={20} color={HomeColors.green} />
                </View>
                <View style={styles.cardText}>
                  <Text style={styles.cardTitle}>Saved Books</Text>
                  <Text style={styles.cardSubtitle}>
                    Quick access to your saved references
                  </Text>
                </View>
                <View style={styles.soonPill}>
                  <Text style={styles.soonText}>Soon</Text>
                </View>
              </View>
              {savedBooksNote && (
                <Text style={styles.inlineNote} accessibilityLiveRegion="polite">
                  Saving books is coming soon.
                </Text>
              )}
            </PressableScale>

            {/* Hikmah Tree progress */}
            <PressableScale
              onPress={handleHikmah}
              style={styles.card}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel={`Hikmah Tree. ${getLearningLine(learning)}`}
              accessibilityHint="Resumes your learning"
            >
              <View style={styles.hikmahHeader}>
                <View style={styles.iconChip}>
                  <Ionicons name="leaf-outline" size={20} color={HomeColors.green} />
                </View>
                <View style={styles.cardText}>
                  <Text style={styles.cardTitle}>Hikmah Tree</Text>
                  <Text style={styles.cardSubtitle}>
                    Resume your learning journey
                  </Text>
                </View>
              </View>
              <Text style={styles.levelText}>{getLearningLine(learning)}</Text>
              <View
                style={styles.track}
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: percent }}
              >
                <View style={[styles.fill, { width: `${percent}%` }]} />
              </View>
            </PressableScale>

            {/* Past chats */}
            <View style={styles.card}>
              <Text style={styles.pastTitle} accessibilityRole="header">
                Past Chats
              </Text>
              {renderChats()}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );

  function renderChats() {
    if (!isSignedIn) {
      return (
        <Text style={styles.stateText}>
          Sign in to see your past chats.
        </Text>
      );
    }
    if (chats.kind === "loading" || chats.kind === "idle") {
      return (
        <View style={styles.stateRow}>
          <ActivityIndicator color={HomeColors.green} />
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
      return (
        <Text style={styles.stateText}>No chats match “{trimmedQuery}”</Text>
      );
    }
    return filteredChats.map((item, index) => {
      const title = item.title?.trim() || "Untitled chat";
      const dateLabel = formatChatDate(item.last_message_at || item.updated_at);
      return (
        <View key={item.session_id}>
          {index > 0 && <View style={styles.divider} />}
          <PressableScale
            onPress={() => handleOpenChat(item.session_id)}
            style={styles.chatRow}
            scaleTo={0.97}
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${dateLabel}`}
            accessibilityHint="Opens this chat"
          >
            <View style={styles.chatChip}>
              <Ionicons
                name="chatbubble-outline"
                size={20}
                color={HomeColors.green}
              />
            </View>
            <View style={styles.chatText}>
              <Text style={styles.chatTitle} numberOfLines={1}>
                {title}
              </Text>
              {!!dateLabel && <Text style={styles.chatDate}>{dateLabel}</Text>}
            </View>
            <Ionicons name="arrow-forward" size={18} color={HomeColors.green} />
          </PressableScale>
        </View>
      );
    });
  }
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { backgroundColor: HomeColors.backdrop },
  panel: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: HomeColors.page,
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 12,
  },
  content: { paddingHorizontal: 16, gap: 14 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 2,
    marginBottom: 14,
  },
  closeButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    marginRight: -6,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
    borderRadius: HomeRadii.chip,
    borderWidth: 1,
    borderColor: HomeColors.border,
    backgroundColor: HomeColors.page,
    paddingLeft: 14,
    paddingRight: 4,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: HomeColors.ink,
    paddingVertical: 10,
  },
  clearButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
  },
  supportButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: HomeColors.border,
    backgroundColor: HomeColors.page,
  },
  supportText: { fontSize: 16, fontWeight: "700", color: HomeColors.green },
  card: {
    backgroundColor: HomeColors.card,
    borderWidth: 1,
    borderColor: HomeColors.border,
    borderRadius: HomeRadii.card,
    padding: 14,
  },
  savedCard: {
    backgroundColor: HomeColors.mint,
    borderColor: HomeColors.mintStrong,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  savedRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconChip: {
    width: 40,
    height: 40,
    borderRadius: HomeRadii.chip,
    backgroundColor: HomeColors.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  savedChip: { backgroundColor: "rgba(255,255,255,0.65)" },
  cardText: { flex: 1, minWidth: 0 },
  cardTitle: { fontSize: 16, fontWeight: "600", color: HomeColors.ink },
  cardSubtitle: {
    fontSize: 13,
    lineHeight: 17,
    color: HomeColors.muted,
    marginTop: 1,
  },
  soonPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: HomeRadii.pill,
    backgroundColor: HomeColors.mintStrong,
  },
  soonText: { fontSize: 13, fontWeight: "700", color: HomeColors.greenDeep },
  inlineNote: {
    marginTop: 10,
    fontSize: 14,
    color: HomeColors.greenDeep,
  },
  hikmahHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  levelText: {
    marginTop: 12,
    fontSize: 14,
    fontWeight: "700",
    color: HomeColors.green,
  },
  track: {
    marginTop: 8,
    height: 6,
    borderRadius: 3,
    backgroundColor: HomeColors.mint,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: 4, backgroundColor: HomeColors.green },
  pastTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: HomeColors.ink,
    marginBottom: 8,
  },
  divider: { height: 1, backgroundColor: HomeColors.divider, marginLeft: 0 },
  chatRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 58,
    paddingVertical: 7,
    paddingLeft: 6,
    borderRadius: 12,
  },
  chatChip: {
    width: 38,
    height: 38,
    borderRadius: HomeRadii.chip,
    backgroundColor: HomeColors.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  chatText: { flex: 1, minWidth: 0 },
  chatTitle: { fontSize: 15, fontWeight: "600", color: HomeColors.ink },
  chatDate: { fontSize: 13, color: HomeColors.muted, marginTop: 2 },
  stateRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  stateText: {
    fontSize: 15,
    lineHeight: 21,
    color: HomeColors.inkSoft,
    paddingVertical: 8,
  },
  retryButton: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: HomeRadii.pill,
    backgroundColor: HomeColors.mint,
    marginTop: 4,
  },
  retryText: { fontSize: 15, fontWeight: "700", color: HomeColors.greenDeep },
});
