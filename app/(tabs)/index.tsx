/**
 * Home screen — greeting, "Ask About Islam" prompt box, Continue Learning,
 * and Quiz of the Day. The menu button opens HomeSidebar.
 */

import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  findNodeHandle,
} from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import DeenWordmark from "@/components/home/DeenWordmark";
import HomeSidebar from "@/components/home/HomeSidebar";
import { getTabBarClearance } from "@/components/navigation/tabBarMetrics";
import PressableScale from "@/components/ui/PressableScale";
import { HomeColors as C, HomeFonts as F } from "@/constants/homeDesign";
import { useLearningProgress } from "@/hooks/useLearningProgress";
import { setPendingChatPrompt } from "@/utils/pendingChatPrompt";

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

  const [question, setQuestion] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [showVoiceHint, setShowVoiceHint] = useState(false);


  const inputRef = useRef<TextInput>(null);
  const menuButtonRef = useRef<View>(null);

  // The Home design is white-only; keep the status bar dark while it's shown.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle("dark");
      return () => setStatusBarStyle("auto");
    }, [])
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

  const askDeen = () => {
    const prompt = question.trim();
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
    AccessibilityInfo.announceForAccessibility(
      "Voice input is coming soon."
    );
  };

  const quizAnswered = quizAnswer !== null;
  const quizCorrect = quizAnswer === QUIZ_OF_THE_DAY.correct;

  return (
    <View style={styles.screen}>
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
        {/* Header: menu at left, logo centered across the screen */}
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
            <Ionicons name="menu" size={32} color={C.menuIcon} />
          </PressableScale>
          <DeenWordmark size={44} />
        </View>

        <View style={styles.intro}>
          <Text style={styles.greeting}>Salam Alaykom,</Text>
          <Text style={styles.title} accessibilityRole="header">
            Ask About Islam.
          </Text>
        </View>

        {/* Question box */}
        <PressableScale
          accessible={false}
          onPress={() => inputRef.current?.focus()}
          scaleTo={1}
          pressedOpacity={1}
          style={styles.promptCard}
        >
          <TextInput
            ref={inputRef}
            value={question}
            onChangeText={setQuestion}
            placeholder="What’s on your mind?..."
            placeholderTextColor={C.placeholder}
            multiline
            textAlignVertical="top"
            style={styles.promptInput}
            accessibilityLabel="Your question for Deen"
            returnKeyType="send"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={askDeen}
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
                  <Text style={styles.voiceHintText}>
                    Voice input is coming soon
                  </Text>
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
                <Ionicons name="mic-outline" size={28} color={C.ink} />
                <Ionicons
                  name="sparkles"
                  size={11}
                  color={C.ink}
                  style={styles.voiceSparkle}
                />
              </PressableScale>
            </View>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Ask Deen"
              accessibilityHint="Opens chat with your question"
              onPress={askDeen}
              scaleTo={0.94}
              style={styles.askButton}
            >
              <Text style={styles.askButtonText}>Ask Deen</Text>
              <Ionicons name="arrow-forward" size={18} color="#fff" />
            </PressableScale>
          </View>
        </PressableScale>

        {/* Continue Learning */}
        <Text style={[styles.sectionTitle, styles.learningHeading]}>
          Continue Learning
        </Text>
        <ContinueLearningCard
          learning={learning}
          onPress={() => router.push(learning.resumeHref as Href)}
        />

        {/* Quiz of the Day */}
        <Text style={[styles.sectionTitle, styles.quizHeading]}>
          Quiz of The Day
        </Text>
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
                  accessibilityState={{
                    checked: isPicked,
                    disabled: quizAnswered,
                  }}
                  disabled={quizAnswered}
                  onPress={() => setQuizAnswer(letter)}
                  scaleTo={0.95}
                  style={[
                    styles.answerButton,
                    showCorrect && styles.answerCorrect,
                    showWrong && styles.answerWrong,
                  ]}
                >
                  <Text
                    style={[
                      styles.answerLetter,
                      showCorrect && styles.answerTextOnGreen,
                      showWrong && styles.answerTextWrong,
                    ]}
                  >
                    {letter}
                  </Text>
                  <Text
                    style={[
                      styles.answerText,
                      showCorrect && styles.answerTextOnGreen,
                      showWrong && styles.answerTextWrong,
                    ]}
                    numberOfLines={1}
                  >
                    {text}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
          {quizAnswered && (
            <Animated.View
              entering={FadeIn.duration(220)}
              style={styles.quizFeedbackRow}
              accessibilityLiveRegion="polite"
            >
              <Text
                style={[
                  styles.quizFeedback,
                  { color: quizCorrect ? C.correct : C.incorrect },
                ]}
              >
                {quizCorrect ? "Correct! " : "Not quite. "}
                <Text style={styles.quizExplanation}>
                  {QUIZ_OF_THE_DAY.explanation}
                </Text>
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

      {/* Keeps scrolled content from showing under the status bar */}
      <View
        pointerEvents="none"
        style={[styles.statusBarScrim, { height: insets.top }]}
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

interface ContinueLearningCardProps {
  learning: ReturnType<typeof useLearningProgress>;
  onPress: () => void;
}

function ContinueLearningCard({ learning, onPress }: ContinueLearningCardProps) {
  const { status, tree, percent, lessonsLeft, total } = learning;

  let eyebrow = "Hikmah Tree";
  let title = tree?.title ?? "";
  let caption = "";

  if (status === "loading" && !tree) {
    title = "Loading your progress…";
  } else if (status === "error" && !tree) {
    title = "Explore Hikmah Trees";
    caption = "Couldn’t load your progress";
  } else if (status === "empty" || !tree) {
    title = "Start your learning journey";
    caption = "Browse Hikmah Trees";
  } else if (total > 0 && lessonsLeft === 0) {
    caption = "100% · Completed";
  } else {
    caption = `${percent}% · ${lessonsLeft} ${lessonsLeft === 1 ? "Lesson" : "Lessons"} Left`;
  }

  const showBar = !!tree && status !== "empty";

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`Continue learning: ${title}. ${caption}`}
      accessibilityHint="Opens your Hikmah lesson"
      onPress={onPress}
      scaleTo={0.97}
      style={styles.learningCard}
    >
      <View style={styles.learningArtwork}>
        <Ionicons name="leaf-outline" size={26} color={C.green} />
      </View>
      <View style={styles.learningInfo}>
        <Text style={styles.learningEyebrow}>{eyebrow}</Text>
        <Text style={styles.learningTitle} numberOfLines={1}>
          {title}
        </Text>
        {showBar && (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${percent}%` }]} />
          </View>
        )}
        {!!caption && <Text style={styles.progressCaption}>{caption}</Text>}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.page },
  statusBarScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: C.page,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    alignSelf: "center",
    width: "100%",
    maxWidth: 560,
  },

  header: {
    height: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  menuButton: {
    position: "absolute",
    left: 4,
    top: 8,
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },

  intro: { marginTop: 24, marginBottom: 12, paddingHorizontal: 5 },
  greeting: {
    color: C.inkSoft,
    fontSize: 20,
    fontFamily: F.serifItalic,
    marginBottom: 2,
  },
  title: {
    color: "#050505",
    fontSize: 33,
    lineHeight: 40,
    fontWeight: "800",
    letterSpacing: -0.6,
  },

  promptCard: {
    height: 186,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.borderStrong,
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 12,
    backgroundColor: C.page,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  promptInput: {
    flex: 1,
    color: C.ink,
    fontSize: 17,
    lineHeight: 24,
    fontFamily: F.serifItalic,
    paddingHorizontal: 6,
    paddingTop: 4,
    paddingBottom: 4,
  },
  promptActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  voiceButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  voiceSparkle: { position: "absolute", top: 7, right: 7 },
  voiceHint: {
    position: "absolute",
    bottom: 48,
    left: 0,
    backgroundColor: C.ink,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    width: 196,
  },
  voiceHintText: { color: "#fff", fontSize: 13, fontFamily: F.sansMedium },
  askButton: {
    height: 40,
    minWidth: 118,
    borderRadius: 20,
    paddingHorizontal: 16,
    backgroundColor: C.green,
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  askButtonText: {
    color: "#fff",
    fontSize: 15,
    fontFamily: F.sansSemiBold,
    letterSpacing: 0.2,
  },

  sectionTitle: {
    color: C.ink,
    fontSize: 17,
    fontFamily: F.sansSemiBold,
    letterSpacing: -0.2,
    marginLeft: 2,
    marginBottom: 6,
  },
  learningHeading: { marginTop: 30 },
  learningCard: {
    minHeight: 92,
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 14,
    backgroundColor: C.card,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  learningArtwork: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    borderColor: C.mintStrong,
    backgroundColor: C.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  learningInfo: { flex: 1, minWidth: 0 },
  learningEyebrow: {
    color: C.inkSoft,
    fontSize: 15,
    fontFamily: F.serifItalic,
  },
  learningTitle: {
    color: C.greenDeep,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "800",
    fontStyle: "italic",
  },
  progressTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: C.mint,
    marginTop: 6,
    overflow: "hidden",
  },
  progressFill: { height: "100%", backgroundColor: C.green, borderRadius: 3 },
  progressCaption: {
    color: C.muted,
    fontSize: 12,
    fontFamily: F.sansMedium,
    letterSpacing: 0.2,
    marginTop: 6,
  },

  quizHeading: { marginTop: 26, color: "#0d3b37" },
  quizCard: {
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 14,
    backgroundColor: C.card,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
    alignItems: "center",
  },
  quizQuestion: {
    color: "#0f3d35",
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "800",
    fontStyle: "italic",
    textAlign: "center",
    marginBottom: 14,
  },
  answers: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  answerButton: {
    width: "48%",
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.answerBorder,
    backgroundColor: C.page,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 10,
  },
  answerCorrect: { backgroundColor: C.green, borderColor: C.green },
  answerWrong: { backgroundColor: C.incorrectBg, borderColor: C.incorrect },
  answerLetter: { color: C.green, fontSize: 13, fontFamily: F.sansBold },
  answerText: { color: C.ink, fontSize: 14, fontFamily: F.sansMedium, flexShrink: 1 },
  answerTextOnGreen: { color: "#fff" },
  answerTextWrong: { color: C.incorrect },
  quizFeedbackRow: {
    width: "100%",
    marginTop: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  quizFeedback: { flex: 1, fontSize: 14, lineHeight: 20, fontFamily: F.sansBold },
  quizExplanation: { color: C.inkSoft, fontFamily: F.serifItalic, fontSize: 15 },
  retryButton: { paddingVertical: 2 },
  retryText: {
    color: C.green,
    fontSize: 14,
    fontFamily: F.sansSemiBold,
    textDecorationLine: "underline",
  },
});
