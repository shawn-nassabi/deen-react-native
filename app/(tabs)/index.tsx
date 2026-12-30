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
  ActivityIndicator,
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
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import DirectionalIcon from "@/components/ui/DirectionalIcon";
import AtmosphereBackground from "@/components/atmosphere/AtmosphereBackground";
import DeenWordmark from "@/components/home/DeenWordmark";
import HomeSidebar from "@/components/home/HomeSidebar";
import SupportPrompt from "@/components/support/SupportPrompt";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { dateLocale } from "@/utils/dateLocale";
import { startTextAlign } from "@/utils/textAlign";
import { getTabBarClearance } from "@/components/navigation/tabBarMetrics";
import PressableScale from "@/components/ui/PressableScale";
import ProgressPill from "@/components/ui/ProgressPill";
import { HIKMAH_TREE_ART } from "@/constants/artwork";
import {
  DeenRadii as R,
  DeenSpace as S,
  DeenType as T,
  type DeenTheme,
} from "@/constants/deenTheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import { useDailyQuiz } from "@/hooks/useDailyQuiz";
import { useLearningProgress } from "@/hooks/useLearningProgress";
import { setPendingChatPrompt } from "@/utils/pendingChatPrompt";
import {
  disableQuizReminder,
  enableQuizReminder,
  isQuizReminderOn,
} from "@/utils/quizReminder";

// Short prompts for the Home chips live in homeScreen.suggestedQuestions.



// "quiz" scrolls Home down to the Daily quiz instead of navigating.
const SHORTCUTS: {
  /** i18n key under homeScreen. */
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  href: Href | "quiz";
}[] = [
  { label: "shortcutQuiz", icon: "bulb", href: "quiz" },
  { label: "shortcutHikmah", icon: "leaf", href: "/hikmah" },
  { label: "shortcutLibrary", icon: "library", href: "/references" },
  { label: "shortcutSettings", icon: "settings-sharp", href: "/settings" as Href },
];

/** Staggered rise-in for Home sections; Reduce Motion skips it. */
const enter = (i: number) =>
  FadeInDown.delay(60 + i * 70)
    .duration(520)
    .springify()
    .damping(20)
    .stiffness(140);

export default function HomeScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const suggestedQuestions = useMemo(() => {
    const list = t("homeScreen.suggestedQuestions", { returnObjects: true });
    return Array.isArray(list) ? (list as string[]) : [];
  }, [t]);
  const insets = useSafeAreaInsets();
  const learning = useLearningProgress();
  const theme = useDeenTheme();
  const { languageCode, isRTL } = useLanguagePreference();
  const styles = useMemo(() => makeStyles(theme, startTextAlign(isRTL)), [theme, isRTL]);

  const [question, setQuestion] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const { quiz, loadError, submitError, submitting, submit, reload } = useDailyQuiz();
  const streak = quiz?.streak;
  const [reminderOn, setReminderOn] = useState(false);
  const [reminderNote, setReminderNote] = useState<string | null>(null);
  useEffect(() => {
    isQuizReminderOn().then(setReminderOn);
  }, []);
  useEffect(() => {
    if (!reminderNote) return;
    AccessibilityInfo.announceForAccessibility(reminderNote);
    const timer = setTimeout(() => setReminderNote(null), 3200);
    return () => clearTimeout(timer);
  }, [reminderNote]);
  const toggleReminder = async () => {
    if (reminderOn) {
      await disableQuizReminder();
      setReminderOn(false);
      setReminderNote(t("homeScreen.reminderOff"));
      return;
    }
    const ok = await enableQuizReminder();
    setReminderOn(ok);
    setReminderNote(ok ? t("homeScreen.reminderOn") : t("homeScreen.reminderDenied"));
  };
  const hoursToNext = Math.max(1, Math.ceil((new Date().setHours(24, 0, 0, 0) - Date.now()) / 3600000));
  const todayLabel = new Date().toLocaleDateString(dateLocale(languageCode), { weekday: "long", month: "short", day: "numeric" });
  useFocusEffect(
    useCallback(() => {
      // Re-read so a change made in Settings shows on the quiz bell.
      isQuizReminderOn().then(setReminderOn);
    }, [])
  );
  const [showVoiceHint, setShowVoiceHint] = useState(false);

  const inputRef = useRef<TextInput>(null);
  const scrollRef = useRef<ScrollView>(null);
  // Y offset of the Daily quiz section, for the Quiz shortcut.
  const quizY = useRef(0);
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
      // Hand back to the app theme (root layout), not the phone's setting.
      return () => setStatusBarStyle(theme.statusBar);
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
    setPendingChatPrompt(prompt, { autoSend: true });
    setQuestion("");
    router.push("/chat");
  };

  const handleVoicePress = () => {
    setShowVoiceHint(true);
    AccessibilityInfo.announceForAccessibility(t("homeScreen.voiceSoon"));
  };

  const quizResult = quiz?.answer ?? null;
  const quizAnswered = quizResult !== null;
  const quizCorrect = quizResult?.is_correct ?? false;
  const quizErrorText = (kind: "offline" | "failed") =>
    kind === "offline" ? t("homeScreen.quizOffline") : t("homeScreen.quizFailed");

  return (
    <View style={styles.screen}>
      <AtmosphereBackground />

      <ScrollView
        ref={scrollRef}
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
            accessibilityLabel={t("homeScreen.openMenu")}
            accessibilityState={{ expanded: menuOpen }}
            onPress={() => setMenuOpen(true)}
            scaleTo={0.88}
            style={styles.menuButton}
          >
            <Ionicons name="menu" size={24} color={theme.text} />
          </PressableScale>
          <DeenWordmark size={32} color={theme.logo} />
        </View>

        <Animated.View entering={enter(0)}>
<View style={styles.intro}>
          <Text style={styles.greeting}>{t("homeScreen.greeting")}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t("homeScreen.title")}
          </Text>
        </View>
        </Animated.View>

        {/* Question box */}
        <Animated.View entering={enter(1)}>
        <Animated.View style={[styles.promptCard, promptGlow]}>
          <TextInput
            ref={inputRef}
            value={question}
            onChangeText={setQuestion}
            onFocus={() => (focus.value = withTiming(1, { duration: 220 }))}
            onBlur={() => (focus.value = withTiming(0, { duration: 220 }))}
            placeholder={t("homeScreen.placeholder")}
            placeholderTextColor={theme.textMuted}
            selectionColor={theme.accent}
            multiline
            textAlignVertical="top"
            style={[styles.promptInput, { textAlign: isRTL ? "right" : "left" }]}
            accessibilityLabel={t("homeScreen.inputLabel")}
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
                  <Text style={styles.voiceHintText}>{t("homeScreen.voiceSoon")}</Text>
                </Animated.View>
              )}
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={t("homeScreen.voiceLabel")}
                accessibilityHint={t("homeScreen.voiceHint")}
                onPress={handleVoicePress}
                scaleTo={0.88}
                style={styles.voiceButton}
              >
                <Ionicons name="mic-outline" size={21} color={theme.textSecondary} />
              </PressableScale>
            </View>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={t("homeScreen.askDeen")}
              accessibilityHint={t("homeScreen.askDeenHint")}
              onPress={() => askDeen()}
              scaleTo={0.94}
              style={styles.askButton}
            >
              <Text style={styles.askButtonText}>{t("homeScreen.askDeen")}</Text>
              <DirectionalIcon name="arrow-forward" size={15} color={theme.accentText} />
            </PressableScale>
          </View>
        </Animated.View>
        </Animated.View>

        {/* Suggested questions, scrolling edge to edge */}
        <Animated.View entering={enter(2)}>
        {suggestedQuestions.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.suggestionsScroller}
            contentContainerStyle={styles.suggestions}
            accessibilityLabel={t("homeScreen.suggestedLabel")}
          >
            {suggestedQuestions.map((q) => (
              <PressableScale
                key={q}
                accessibilityRole="button"
                accessibilityLabel={q}
                accessibilityHint={t("homeScreen.suggestedHint")}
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
        </Animated.View>

        {/* Shortcuts: round icon buttons resting in soft wells */}
        <Animated.View entering={enter(3)} style={styles.shortcuts}>
          {SHORTCUTS.map((item) => (
            <PressableScale
              key={item.label}
              accessibilityRole="button"
              accessibilityLabel={item.href === "quiz" ? t("homeScreen.quizShortcutLabel") : t(`homeScreen.${item.label}`)}
              accessibilityHint={item.href === "quiz" ? t("homeScreen.quizShortcutHint") : undefined}
              onPress={() =>
                item.href === "quiz"
                  ? scrollRef.current?.scrollTo({ y: Math.max(quizY.current - 12, 0), animated: true })
                  : router.push(item.href)
              }
              scaleTo={0.94}
              style={styles.shortcutWell}
            >
              <View style={styles.shortcutIcon} importantForAccessibility="no-hide-descendants">
                <Ionicons name={item.icon} size={21} color={theme.text} />
              </View>
              <Text style={styles.shortcutLabel}>{t(`homeScreen.${item.label}`)}</Text>
            </PressableScale>
          ))}
        </Animated.View>

        {/* Continue Learning */}
        <Animated.View entering={enter(4)}>
        <Text style={[styles.sectionTitle, styles.learningHeading]}>{t("homeScreen.continueLearning")}</Text>
        <ContinueLearningCard
          learning={learning}
          styles={styles}
          theme={theme}
          onPress={() => router.push(learning.resumeHref as Href)}
        />


        </Animated.View>

        {/* Quiz of the Day */}
        <Animated.View
          entering={enter(5)}
          onLayout={(e) => (quizY.current = e.nativeEvent.layout.y)}
        >
        <Text style={[styles.sectionTitle, styles.quizHeading]}>{t("homeScreen.dailyQuiz")}</Text>
        <View style={styles.quizCard}>
          <View style={styles.quizTop}>
            <View style={styles.quizIcon}>
              <Ionicons name="bulb" size={17} color={theme.accent} />
            </View>
            <View style={styles.quizTopText}>
              <Text style={styles.quizEyebrow}>{t("homeScreen.todaysQuestion")}</Text>
              <Text style={styles.quizDate}>{todayLabel}</Text>
            </View>
            <PressableScale
              onPress={toggleReminder}
              scaleTo={0.9}
              hitSlop={6}
              accessibilityRole="switch"
              accessibilityState={{ checked: reminderOn }}
              accessibilityLabel={t("homeScreen.reminderLabel")}
              style={[styles.bellButton, reminderOn && styles.bellButtonOn]}
            >
              <Ionicons
                name={reminderOn ? "notifications" : "notifications-outline"}
                size={17}
                color={reminderOn ? theme.accentText : theme.text}
              />
            </PressableScale>
            {streak && streak.count > 0 ? (
              <View
                style={styles.streakPill}
                accessible
                accessibilityLabel={t("homeScreen.streakLabel", { count: streak.count })}
              >
                <Ionicons name="flame" size={14} color={theme.accent} />
                <Text style={styles.streakText}>
                  {t("homeScreen.streakDays", { count: streak.count })}
                </Text>
              </View>
            ) : null}
          </View>
          {reminderNote && (
            <Animated.Text
              entering={FadeIn.duration(180)}
              exiting={FadeOut.duration(180)}
              style={styles.reminderNote}
              accessibilityLiveRegion="polite"
            >
              {reminderNote}
            </Animated.Text>
          )}
          {quiz ? (
            <>
              <Text style={styles.quizQuestion} accessibilityRole="header">{quiz.question}</Text>
              <View style={styles.answers} accessibilityRole="radiogroup">
                {quiz.options.map(({ letter, text }) => {
                  const isPicked = quizResult?.selected === letter;
                  const isCorrect = letter === quizResult?.correct;
                  const showCorrect = quizAnswered && isCorrect;
                  const showWrong = isPicked && !isCorrect;
                  return (
                    <React.Fragment key={letter}>
                    <PressableScale
                      accessibilityRole="radio"
                      accessibilityLabel={`${letter}, ${text}`}
                      accessibilityState={{
                        checked: isPicked,
                        disabled: quizAnswered || submitting !== null,
                        busy: submitting === letter,
                      }}
                      disabled={quizAnswered || submitting !== null}
                      onPress={() => submit(letter)}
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
                      >
                        {text}
                      </Text>
                      {submitting === letter && (
                        <ActivityIndicator size="small" color={theme.accent} />
                      )}
                      {showCorrect && (
                        <Animated.View entering={FadeIn.duration(220)}>
                          <Ionicons name="checkmark" size={16} color={theme.accent} />
                        </Animated.View>
                      )}
                    </PressableScale>
                    {isPicked && quizResult && (
                      <Animated.View
                        entering={FadeInDown.duration(260)}
                        style={[
                          styles.quizFeedbackRow,
                          { borderStartColor: quizCorrect ? theme.accent : theme.danger },
                        ]}
                        accessibilityLiveRegion="polite"
                      >
                        <Text
                          style={[
                            styles.quizFeedback,
                            { color: quizCorrect ? theme.accent : theme.danger },
                          ]}
                        >
                          {quizCorrect ? t("homeScreen.correct") : t("homeScreen.notQuite", { answer: quizResult.correct })}
                          <Text style={styles.quizExplanation}>{quizResult.explanation}</Text>
                          <Text style={styles.quizSource}>{"\n"}{quiz.source}</Text>
                        </Text>
                      </Animated.View>
                    )}
                    </React.Fragment>
                  );
                })}
              </View>
              {submitError && (
                <Text style={styles.quizError} accessibilityLiveRegion="polite">
                  {quizErrorText(submitError)}
                </Text>
              )}
            </>
          ) : loadError ? (
            <View style={styles.quizUnavailable}>
              <Text style={styles.quizUnavailableText}>{quizErrorText(loadError)}</Text>
              <PressableScale accessibilityRole="button" onPress={reload} hitSlop={8} style={styles.retryButton}>
                <Text style={styles.retryText}>{t("homeScreen.tryAgain")}</Text>
              </PressableScale>
            </View>
          ) : (
            <ActivityIndicator style={styles.quizLoading} color={theme.accent} />
          )}
          <View style={styles.quizFooter}>
            <Ionicons name="time-outline" size={13} color={theme.textSecondary} />
            <Text style={styles.quizFooterText}>
              {t("homeScreen.nextQuestion", { count: hoursToNext })}
            </Text>
          </View>
        </View>
        </Animated.View>
      </ScrollView>

      {/* Fades scrolled content out under the status bar */}
      <LinearGradient
        pointerEvents="none"
        colors={[theme.bg, theme.bg + "00"]}
        style={[styles.statusBarScrim, { height: insets.top + 8 }]}
      />

      <SupportPrompt />

      <HomeSidebar
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        onDismissed={restoreMenuFocus}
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
  const { t } = useTranslation();
  const { status, tree, percent, lessonsLeft, total } = learning;

  let title = tree?.title ?? "";
  let meta = total > 0 ? t("homeScreen.treeLessons", { count: total }) : t("homeScreen.treeLabel");
  let action = percent > 0 ? t("homeScreen.continue") : t("homeScreen.startLearning");

  if (status === "loading" && !tree) {
    title = t("homeScreen.loadingProgress");
    meta = t("homeScreen.treeLabel");
  } else if (status === "error" && !tree) {
    title = t("homeScreen.exploreTrees");
    meta = t("homeScreen.progressFailed");
    action = t("homeScreen.browse");
  } else if (status === "empty" || !tree) {
    title = t("homeScreen.startJourney");
    meta = t("homeScreen.journeyMeta");
    action = t("homeScreen.browseTrees");
  } else if (total > 0 && lessonsLeft === 0) {
    meta = t("homeScreen.treeCompleted");
    action = t("homeScreen.review");
  } else if (percent > 0) {
    meta = t("homeScreen.treeLessonsLeft", { count: lessonsLeft });
  }

  const showBar = !!tree && status !== "empty" && total > 0;
  const done = Math.max(0, total - lessonsLeft);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${meta}. ${action}`}
      accessibilityHint={t("homeScreen.openLessonHint")}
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
          <View style={styles.progressWrap}>
            <ProgressPill
              done={done}
              total={total}
              unit={t("homeScreen.lessonUnit", { count: total })}
              trackColor="rgba(255,255,255,0.18)"
              fillColor="#FFFFFF"
              textColor="#FFFFFF"
              mutedColor="rgba(255,255,255,0.88)"
            />
          </View>
        )}
        <View style={styles.learningAction}>
          <Text style={styles.learningActionText}>{action}</Text>
          <DirectionalIcon name="arrow-forward" size={14} color={learningActionInk(theme)} />
        </View>
      </View>
    </PressableScale>
  );
}

/** Ink for the white pill button on the green card. */
function learningActionInk(t: DeenTheme) {
  return t.scheme === "dark" ? "#06231B" : "#1F7F5C";
}

/** The Hikmah card is always deep emerald, so its accent is mint in both themes. */
function learningAccent(t: DeenTheme) {
  return t.scheme === "dark" ? t.accent : "#FFFFFF";
}

function makeStyles(t: DeenTheme, textAlign: "left" | "right") {
  const dark = t.scheme === "dark";
  const onEmerald = "#F4FAF7";
  const onEmeraldSoft = "rgba(244,250,247,0.86)";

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

    intro: { marginTop: 30, marginBottom: 26, alignItems: "center" },
    greeting: { ...T.greeting, fontSize: 17, color: t.textSecondary, marginBottom: 6 },
    title: {
      fontSize: 40,
      lineHeight: 44,
      fontWeight: "700",
      letterSpacing: -1.4,
      color: t.heading,
      textAlign: "center",
    },

    promptCard: {
      backgroundColor: t.surfaceStrong,
      borderRadius: R.field,
      borderWidth: StyleSheet.hairlineWidth,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 12,
      shadowColor: dark ? "#12B886" : "#1E2A25",
      shadowOffset: { width: 0, height: dark ? 0 : 8 },
      shadowRadius: dark ? 18 : 20,
      ...(dark ? null : { shadowOpacity: 0.07 }),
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
      paddingHorizontal: 18,
      height: 42,
      minWidth: 44,
      shadowColor: t.accent,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: dark ? 0.25 : 0.4,
      shadowRadius: 12,
    },
    askButtonText: { ...T.label, color: t.accentText },

    suggestionsScroller: { marginTop: S.md, marginHorizontal: -S.gutter },
    suggestions: { paddingHorizontal: S.gutter, gap: 6 },
    suggestionChip: {
      borderRadius: R.pill,
      backgroundColor: t.surfaceRaised,
      paddingHorizontal: 15,
      paddingVertical: 9,
    },
    suggestionText: { ...T.meta, fontSize: 14, fontWeight: "500", color: t.text },


    shortcuts: { flexDirection: "row", gap: 10, marginTop: 24 },
    shortcutWell: {
      flex: 1,
      alignItems: "center",
      paddingTop: 10,
      paddingBottom: 12,
      borderRadius: 40,
      backgroundColor: t.surfaceRaised,
    },
    shortcutIcon: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: dark ? "rgba(255,255,255,0.08)" : "#FFFFFF",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: dark ? 0 : 0.08,
      shadowRadius: 8,
    },
    shortcutLabel: { ...T.meta, fontSize: 12.5, color: t.textSecondary, marginTop: 8 },

    sectionTitle: { ...T.section, textAlign, fontSize: 22, lineHeight: 28, color: t.text, marginBottom: 12 },
    learningHeading: { marginTop: 28 },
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
    learningTitle: { ...T.cardTitle, textAlign, color: onEmerald },
    learningMeta: { ...T.meta, textAlign, color: onEmeraldSoft, marginTop: 4 },
    progressWrap: { marginTop: 14 },
    learningAction: {
      flexDirection: "row",
      alignSelf: "flex-start",
      alignItems: "center",
      gap: 6,
      marginTop: 16,
      backgroundColor: dark ? t.accent : "#FFFFFF",
      borderRadius: R.pill,
      paddingHorizontal: 18,
      height: 40,
    },
    learningActionText: { ...T.label, color: learningActionInk(t) },

    quizHeading: { marginTop: 28 },
    quizCard: {
      backgroundColor: t.surface,
      borderRadius: R.card,
      borderWidth: dark ? StyleSheet.hairlineWidth : 0,
      borderColor: t.border,
      padding: 16,
      paddingTop: 18,
      shadowColor: "#1E2A25",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: dark ? 0 : 0.06,
      shadowRadius: 20,
    },
    quizQuestion: { ...T.cardTitle, textAlign, fontSize: 16.5, lineHeight: 22, color: t.text, marginBottom: 12 },
    answers: { gap: 7 },
    answerButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      borderRadius: R.pill,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: dark ? t.borderStrong : "transparent",
      backgroundColor: dark ? "transparent" : t.bg,
      paddingVertical: 10,
      paddingHorizontal: 12,
      minHeight: 44,
    },
    answerCorrect: { borderColor: t.accent, backgroundColor: t.accentSoft },
    answerWrong: { borderColor: t.danger, backgroundColor: t.dangerSoft },
    answerDimmed: { opacity: 0.5 },
    answerLetterBox: {
      width: 26,
      height: 26,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: dark ? t.surfaceRaised : "#FFFFFF",
    },
    answerLetterBoxCorrect: { backgroundColor: t.accent },
    answerLetter: { ...T.meta, fontWeight: "600", color: t.textMuted },
    answerLetterOnAccent: { color: t.accentText },
    quizTop: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
    quizIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.accentSoft,
    },
    quizTopText: { flex: 1, minWidth: 0 },
    quizEyebrow: { ...T.label, textAlign, fontSize: 14, color: t.text },
    quizDate: { ...T.meta, textAlign, fontSize: 12.5, color: t.textSecondary },
    streakPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      height: 28,
      borderRadius: R.pill,
      backgroundColor: t.accentSoft,
    },
    streakText: { fontSize: 13, fontWeight: "600", color: t.accent },
    bellButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: t.surfaceRaised,
    },
    bellButtonOn: { backgroundColor: t.accent },
    reminderNote: { ...T.meta, textAlign, fontSize: 13, color: t.accent, marginTop: -6, marginBottom: 10 },
    quizFooter: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
      marginTop: 14,
    },
    quizFooterText: { ...T.meta, fontSize: 12.5, color: t.textSecondary },
    answerText: { ...T.body, textAlign, fontSize: 15, flex: 1, color: t.text },
    answerTextWrong: { color: t.danger },
    // Sits right under the chosen answer, tied to it by a coloured rule.
    quizFeedbackRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      marginTop: 2,
      marginBottom: 4,
      marginLeft: 14,
      paddingLeft: 12,
      paddingVertical: 4,
      borderStartWidth: 2,
    },
    quizFeedback: { ...T.meta, textAlign, fontSize: 14, fontWeight: "600", flex: 1 },
    quizSource: { fontWeight: "500", color: t.textMuted },
    quizExplanation: { fontWeight: "400", color: t.textSecondary },
    quizLoading: { marginVertical: 40 },
    quizUnavailable: { alignItems: "center", gap: 8, paddingVertical: 24, paddingHorizontal: 12 },
    quizUnavailableText: { ...T.meta, fontSize: 14, textAlign: "center", color: t.textSecondary },
    quizError: { ...T.meta, textAlign, fontSize: 14, color: t.danger, marginTop: 10 },
    retryButton: { paddingVertical: 2 },
    retryText: { ...T.meta, fontSize: 14, fontWeight: "600", color: t.accent },
  });
}
