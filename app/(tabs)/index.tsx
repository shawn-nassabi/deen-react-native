/**
 * Home screen — greeting, "Ask About Islam" prompt box with suggested
 * questions, Continue Learning (Hikmah) and Quiz of the Day. The menu button
 * opens HomeSidebar.
 *
 * Visual language: deep emerald atmosphere (AtmosphereBackground) with
 * restrained translucent surfaces and mint actions. All colours come from
 * useDeenTheme(), so light and dark share one layout.
 */

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  findNodeHandle,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AtmosphereBackground from "@/components/atmosphere/AtmosphereBackground";
import DeenWordmark from "@/components/home/DeenWordmark";
import HomeSidebar from "@/components/home/HomeSidebar";
import { getTabBarClearance } from "@/components/navigation/tabBarMetrics";
import PressableScale from "@/components/ui/PressableScale";
import { HIKMAH_TREE_ART } from "@/constants/artwork";
import {
  DeenRadii as R,
  DeenSpace as S,
  DeenType as T,
  type DeenTheme,
} from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useLearningProgress } from "@/hooks/useLearningProgress";
import { setPendingChatPrompt } from "@/utils/pendingChatPrompt";

// Short prompts for the Home chips: curious, natural, quick to read.
const SUGGESTED_QUESTIONS = [
  "How do I strengthen my iman?",
  "Why do we make dua?",
  "What is tawakkul?",
  "How can I focus in salah?",
  "What is the meaning of sabr?",
];

// No quiz backend exists yet, so the daily question is static content.
const QUIZ_OF_THE_DAY = {
  question: "Allah Parted the Red Sea for who?",
  answers: [
    { letter: "A", text: "Imam Ali" },
    { letter: "B", text: "Jesus" },
    { letter: "C", text: "Moses" },
    { letter: "D", text: "Imam Hussein" },
  ],
  correct: "C",
  explanation: "Allah parted the sea for Prophet Musa (Moses).",
};

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const learning = useLearningProgress();
  const theme = useDeenTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const [question, setQuestion] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [showVoiceHint, setShowVoiceHint] = useState(false);

  const inputRef = useRef<TextInput>(null);
  const menuButtonRef = useRef<View>(null);

  // Soft glow around the prompt box while it's focused.
  const focus = useSharedValue(0);
  const promptGlow = useAnimatedStyle(() => ({
    borderColor: focus.value > 0.5 ? theme.borderStrong : theme.border,
    shadowOpacity: focus.value * (theme.scheme === "dark" ? 0.3 : 0.14),
  }));

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(theme.statusBar);
      return () => setStatusBarStyle("auto");
    }, [theme.statusBar])
  );

  useEffect(() => {
    if (!showVoiceHint) return;
    const timer = setTimeout(() => setShowVoiceHint(false), 2600);
    return () => clearTimeout(timer);
  }, [showVoiceHint]);

  const restoreMenuFocus = useCallback(() => {
    const node = menuButtonRef.current;
    if (!node) return;
    if (Platform.OS === "web") {
      (node as unknown as { focus?: () => void }).focus?.();
      return;
    }
    const handle = findNodeHandle(node);
    if (handle) AccessibilityInfo.setAccessibilityFocus(handle);
  }, []);

  const askDeen = (text?: string) => {
    const prompt = (text ?? question).trim();
    if (!prompt) {
      inputRef.current?.focus();
      return;
    }
    setPendingChatPrompt(prompt);
    setQuestion("");
    router.push("/chat");
  };

  const handleVoicePress = () => {
    setShowVoiceHint(true);
    AccessibilityInfo.announceForAccessibility("Voice input is coming soon.");
  };

  const quizAnswered = quizAnswer !== null;
  const quizCorrect = quizAnswer === QUIZ_OF_THE_DAY.correct;

  return (
    <View style={styles.screen}>
      <AtmosphereBackground />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top,
            paddingBottom: getTabBarClearance(insets.bottom),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {/* Header: menu at left, logo centred, sitting in the light */}
        <View style={styles.header}>
          <PressableScale
            ref={menuButtonRef}
            accessibilityRole="button"
            accessibilityLabel="Open menu"
            accessibilityState={{ expanded: menuOpen }}
            onPress={() => setMenuOpen(true)}
            scaleTo={0.88}
            style={styles.menuButton}
          >
            <Ionicons name="menu" size={24} color={theme.text} />
          </PressableScale>
          <DeenWordmark size={32} color={theme.logo} />
        </View>

        <View style={styles.intro}>
          <Text style={styles.greeting}>Salam Alaykom,</Text>
          <Text style={styles.title} accessibilityRole="header">
            Ask About Islam.
          </Text>
        </View>

        {/* Question box */}
        <Animated.View style={[styles.promptCard, promptGlow]}>
          <TextInput
            ref={inputRef}
            value={question}
            onChangeText={setQuestion}
            onFocus={() => (focus.value = withTiming(1, { duration: 220 }))}
            onBlur={() => (focus.value = withTiming(0, { duration: 220 }))}
            placeholder="What’s on your mind?"
            placeholderTextColor={theme.textMuted}
            selectionColor={theme.accent}
            multiline
            textAlignVertical="top"
            style={styles.promptInput}
            accessibilityLabel="Your question for Deen"
            returnKeyType="send"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={() => askDeen()}
          />
          <View style={styles.promptActions}>
            <View>
              {showVoiceHint && (
                <Animated.View
                  entering={FadeIn.duration(160)}
                  exiting={FadeOut.duration(200)}
                  style={styles.voiceHint}
                  pointerEvents="none"
                >
                  <Text style={styles.voiceHintText}>Voice input is coming soon</Text>
                </Animated.View>
              )}
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Voice input"
                accessibilityHint="Not available yet"
                onPress={handleVoicePress}
                scaleTo={0.88}
                style={styles.voiceButton}
              >
                <Ionicons name="mic-outline" size={21} color={theme.textSecondary} />
              </PressableScale>
            </View>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Ask Deen"
              accessibilityHint="Opens chat with your question"
              onPress={() => askDeen()}
              scaleTo={0.94}
              style={styles.askButton}
            >
              <Text style={styles.askButtonText}>Ask Deen</Text>
              <Ionicons name="arrow-forward" size={15} color={theme.accentText} />
            </PressableScale>
          </View>
        </Animated.View>

        {/* Suggested questions, scrolling edge to edge */}
        {SUGGESTED_QUESTIONS.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.suggestionsScroller}
            contentContainerStyle={styles.suggestions}
            accessibilityLabel="Suggested questions"
          >
            {SUGGESTED_QUESTIONS.map((q) => (
              <PressableScale
                key={q}
                accessibilityRole="button"
                accessibilityLabel={q}
                accessibilityHint="Asks Deen this question"
                onPress={() => askDeen(q)}
                scaleTo={0.95}
                style={styles.suggestionChip}
              >
                <Text style={styles.suggestionText} numberOfLines={1}>
                  {q}
                </Text>
              </PressableScale>
            ))}
          </ScrollView>
        )}

        {/* Continue Learning */}
        <Text style={[styles.sectionTitle, styles.learningHeading]}>Continue learning</Text>
        <ContinueLearningCard
          learning={learning}
          styles={styles}
          theme={theme}
          onPress={() => router.push(learning.resumeHref as Href)}
        />

        {/* Quiz of the Day */}
        <Text style={[styles.sectionTitle, styles.quizHeading]}>Daily quiz</Text>
        <View style={styles.quizCard}>
          <Text style={styles.quizQuestion}>{QUIZ_OF_THE_DAY.question}</Text>
          <View style={styles.answers} accessibilityRole="radiogroup">
            {QUIZ_OF_THE_DAY.answers.map(({ letter, text }) => {
              const isPicked = quizAnswer === letter;
              const isCorrect = letter === QUIZ_OF_THE_DAY.correct;
              const showCorrect = quizAnswered && isCorrect;
              const showWrong = isPicked && !isCorrect;
              return (
                <PressableScale
                  key={letter}
                  accessibilityRole="radio"
                  accessibilityLabel={`${letter}, ${text}`}
                  accessibilityState={{ checked: isPicked, disabled: quizAnswered }}
                  disabled={quizAnswered}
                  onPress={() => setQuizAnswer(letter)}
                  scaleTo={0.95}
                  style={[
                    styles.answerButton,
                    showCorrect && styles.answerCorrect,
                    showWrong && styles.answerWrong,
                    quizAnswered && !showCorrect && !showWrong && styles.answerDimmed,
                  ]}
                >
                  <View
                    style={[
                      styles.answerLetterBox,
                      showCorrect && styles.answerLetterBoxCorrect,
                    ]}
                  >
                    <Text
                      style={[
                        styles.answerLetter,
                        showCorrect && styles.answerLetterOnAccent,
                        showWrong && styles.answerTextWrong,
                      ]}
                    >
                      {letter}
                    </Text>
                  </View>
                  <Text
                    style={[styles.answerText, showWrong && styles.answerTextWrong]}
                    numberOfLines={1}
                  >
                    {text}
                  </Text>
                  {showCorrect && (
                    <Animated.View entering={FadeIn.duration(220)}>
                      <Ionicons name="checkmark" size={16} color={theme.accent} />
                    </Animated.View>
                  )}
                </PressableScale>
              );
            })}
          </View>
          {quizAnswered && (
            <Animated.View
              entering={FadeIn.duration(260)}
              style={styles.quizFeedbackRow}
              accessibilityLiveRegion="polite"
            >
              <Text
                style={[
                  styles.quizFeedback,
                  { color: quizCorrect ? theme.accent : theme.danger },
                ]}
              >
                {quizCorrect ? "Correct. " : "Not quite. "}
                <Text style={styles.quizExplanation}>{QUIZ_OF_THE_DAY.explanation}</Text>
              </Text>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Try the quiz again"
                onPress={() => setQuizAnswer(null)}
                hitSlop={8}
                style={styles.retryButton}
              >
                <Text style={styles.retryText}>Try again</Text>
              </PressableScale>
            </Animated.View>
          )}
        </View>
      </ScrollView>

      {/* Fades scrolled content out under the status bar */}
      <LinearGradient
        pointerEvents="none"
        colors={[theme.bg, theme.bg + "00"]}
        style={[styles.statusBarScrim, { height: insets.top + 8 }]}
      />

      <HomeSidebar
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onDismissed={restoreMenuFocus}
        learning={learning}
      />
    </View>
  );
}

type Styles = ReturnType<typeof makeStyles>;

interface ContinueLearningCardProps {
  learning: ReturnType<typeof useLearningProgress>;
  styles: Styles;
  theme: DeenTheme;
  onPress: () => void;
}

function ContinueLearningCard({ learning, styles, theme, onPress }: ContinueLearningCardProps) {
  const { status, tree, percent, lessonsLeft, total } = learning;

  let title = tree?.title ?? "";
  let meta = total > 0 ? `Hikmah Tree · ${total} ${total === 1 ? "lesson" : "lessons"}` : "Hikmah Tree";
  let action = percent > 0 ? "Continue" : "Start learning";

  if (status === "loading" && !tree) {
    title = "Loading your progress…";
    meta = "Hikmah Tree";
  } else if (status === "error" && !tree) {
    title = "Explore Hikmah Trees";
    meta = "Couldn’t load your progress";
    action = "Browse";
  } else if (status === "empty" || !tree) {
    title = "Start your learning journey";
    meta = "Guided lessons, one branch at a time";
    action = "Browse trees";
  } else if (total > 0 && lessonsLeft === 0) {
    meta = `Hikmah Tree · Completed`;
    action = "Review";
  } else if (percent > 0) {
    meta = `Hikmah Tree · ${lessonsLeft} ${lessonsLeft === 1 ? "lesson" : "lessons"} left`;
  }

  const showBar = !!tree && status !== "empty" && percent > 0;

  // Progress bar eases to its value on mount.
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(percent, { duration: 700 });
  }, [percent, progress]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${progress.value}%` }));

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${meta}. ${action}`}
      accessibilityHint="Opens your Hikmah lesson"
      onPress={onPress}
      scaleTo={0.985}
      style={styles.learningCard}
    >
      <LinearGradient
        colors={[theme.emeraldTop, theme.emeraldBottom]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {/* Artwork slot (see constants/artwork.ts). Until the illustration
          arrives, a soft light marks where the tree will stand. */}
      {HIKMAH_TREE_ART ? (
        <Image
          source={HIKMAH_TREE_ART}
          style={styles.learningArt}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
      ) : (
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(67,245,188,0.16)", "rgba(67,245,188,0)"]}
          start={{ x: 1, y: 0 }}
          end={{ x: 0.35, y: 0.9 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View style={styles.learningInfo}>
        <Text style={styles.learningTitle} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.learningMeta}>{meta}</Text>
        {showBar && (
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, fillStyle]} />
          </View>
        )}
        <View style={styles.learningAction}>
          <Text style={styles.learningActionText}>{action}</Text>
          <Ionicons name="arrow-forward" size={14} color={learningAccent(theme)} />
        </View>
      </View>
    </PressableScale>
  );
}

/** The Hikmah card is always deep emerald, so its accent is mint in both themes. */
function learningAccent(t: DeenTheme) {
  return t.scheme === "dark" ? t.accent : "#7FF0C8";
}

function makeStyles(t: DeenTheme) {
  const dark = t.scheme === "dark";
  const onEmerald = "#F4FAF7";
  const onEmeraldSoft = "rgba(244,250,247,0.66)";

  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.bg },
    statusBarScrim: { position: "absolute", top: 0, left: 0, right: 0 },
    content: {
      flexGrow: 1,
      paddingHorizontal: S.gutter,
      alignSelf: "center",
      width: "100%",
      maxWidth: 560,
    },

    header: { height: 48, alignItems: "center", justifyContent: "center" },
    menuButton: {
      position: "absolute",
      left: -10,
      top: 2,
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },

    intro: { marginTop: 22, marginBottom: S.lg },
    greeting: { ...T.greeting, color: t.textSecondary, marginBottom: 2 },
    title: { ...T.display, color: t.heading },

    promptCard: {
      backgroundColor: t.surfaceStrong,
      borderRadius: R.field,
      borderWidth: StyleSheet.hairlineWidth,
      paddingHorizontal: 14,
      paddingTop: 13,
      paddingBottom: 10,
      shadowColor: dark ? "#12B886" : "#0F9F72",
      shadowOffset: { width: 0, height: 0 },
      shadowRadius: 18,
    },
    promptInput: {
      ...T.body,
      minHeight: 40,
      color: t.text,
      padding: 0,
    },
    promptActions: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 6,
    },
    voiceButton: {
      width: 36,
      height: 36,
      marginLeft: -8,
      alignItems: "center",
      justifyContent: "center",
    },
    voiceHint: {
      position: "absolute",
      bottom: 42,
      left: -4,
      width: 196,
      backgroundColor: dark ? "#0D241C" : t.text,
      borderColor: t.border,
      borderWidth: dark ? StyleSheet.hairlineWidth : 0,
      borderRadius: R.chip,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    voiceHintText: { ...T.meta, color: "#F4FAF7" },
    askButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: t.accent,
      borderRadius: R.pill,
      paddingHorizontal: 16,
      height: 38,
      minWidth: 44,
      shadowColor: t.accent,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: dark ? 0.18 : 0.12,
      shadowRadius: 8,
    },
    askButtonText: { ...T.label, color: t.accentText },

    suggestionsScroller: { marginTop: S.md, marginHorizontal: -S.gutter },
    suggestions: { paddingHorizontal: S.gutter, gap: 6 },
    suggestionChip: {
      borderRadius: R.chip,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.border,
      backgroundColor: t.surfaceRaised,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    suggestionText: { ...T.meta, fontSize: 14, color: t.textSecondary },

    sectionTitle: { ...T.section, color: t.text, marginBottom: 10 },
    learningHeading: { marginTop: 30 },
    learningCard: {
      borderRadius: R.card,
      overflow: "hidden",
    },
    learningArt: {
      position: "absolute",
      width: 190,
      height: 190,
      right: -34,
      top: -22,
    },
    // Leave room on the right for the tree only once the artwork exists.
    learningInfo: { padding: 18, paddingRight: HIKMAH_TREE_ART ? 128 : 56 },
    learningTitle: { ...T.cardTitle, color: onEmerald },
    learningMeta: { ...T.meta, color: onEmeraldSoft, marginTop: 4 },
    progressTrack: {
      height: 3,
      borderRadius: 2,
      backgroundColor: "rgba(255,255,255,0.12)",
      marginTop: 12,
      overflow: "hidden",
    },
    progressFill: { height: "100%", borderRadius: 2, backgroundColor: learningAccent(t) },
    learningAction: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 14 },
    learningActionText: { ...T.label, color: learningAccent(t) },

    quizHeading: { marginTop: 28 },
    quizCard: {
      backgroundColor: t.surface,
      borderRadius: R.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.border,
      padding: 14,
      paddingTop: 16,
    },
    quizQuestion: { ...T.cardTitle, fontSize: 16.5, lineHeight: 22, color: t.text, marginBottom: 12 },
    answers: { gap: 7 },
    answerButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderRadius: R.chip,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.borderStrong,
      backgroundColor: "transparent",
      paddingVertical: 10,
      paddingHorizontal: 12,
      minHeight: 44,
    },
    answerCorrect: { borderColor: t.accent, backgroundColor: t.accentSoft },
    answerWrong: { borderColor: t.danger, backgroundColor: t.dangerSoft },
    answerDimmed: { opacity: 0.5 },
    answerLetterBox: { width: 16, alignItems: "center" },
    answerLetterBoxCorrect: {},
    answerLetter: { ...T.meta, fontWeight: "600", color: t.textMuted },
    answerLetterOnAccent: { color: t.accent },
    answerText: { ...T.body, fontSize: 15, flex: 1, color: t.text },
    answerTextWrong: { color: t.danger },
    quizFeedbackRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      marginTop: 12,
    },
    quizFeedback: { ...T.meta, fontSize: 14, fontWeight: "600", flex: 1 },
    quizExplanation: { fontWeight: "400", color: t.textSecondary },
    retryButton: { paddingVertical: 2 },
    retryText: { ...T.meta, fontSize: 14, fontWeight: "600", color: t.accent },
  });
}
