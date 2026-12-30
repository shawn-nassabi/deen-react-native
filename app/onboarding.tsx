/**
 * Onboarding flow for first-time Deen users.
 *
 * 14-step horizontal pager:
 *   0  Welcome + ToS consent (gate)
 *   1  Sign up / Sign in (inline, gate)
 *   2  Tradition (gate: selection required)
 *   3  Goals (gate: ≥1 selection required)
 *   4  Knowledge level (gate: selection required)
 *   5  Topics (gate: 1–3 selections; submits POST /onboarding on advance)
 *   6  About Deen
 *   7  Chatbot feature
 *   8  References feature
 *   9  Hikmah trees feature
 *   10 Ask Deen elaboration feature
 *   11 Personalized primers feature
 *   12 AI usage disclosure (gate)
 *   13 You're all set
 *
 * Layout: footer is position:absolute so the FlatList takes full screen height.
 * Each step receives the screen dimensions so flex/centering works correctly.
 */

import React, { useRef, useState, useEffect, useCallback } from "react";
import {
  StyleSheet,
  View,
  FlatList,
  Platform,
  useWindowDimensions,
  ViewToken,
} from "react-native";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  MAX_TOPICS,
  ONBOARDING_OPTIONS,
  type OnboardingQuestion,
} from "@/constants/onboardingOptions";
import { useAuth } from "@/hooks/useAuth";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import { Colors } from "@/constants/theme";
import { saveOnboardingState, getOnboardingState } from "@/utils/onboardingStorage";
import { submitOnboarding, TOO_MANY_TOPICS_ERROR } from "@/utils/onboardingApi";

import OnboardingFooter from "@/components/onboarding/OnboardingFooter";
import OnboardingWebProgressHeader, {
  WEB_ONBOARDING_PROGRESS_HEIGHT,
} from "@/components/onboarding/OnboardingWebProgressHeader";
import OnboardingIntro from "@/components/onboarding/OnboardingIntro";
import WelcomeStep from "@/components/onboarding/WelcomeStep";
import AuthStep from "@/components/onboarding/AuthStep";
import PersonalizationStep from "@/components/onboarding/PersonalizationStep";
import AboutStep from "@/components/onboarding/AboutStep";
import FeatureChatbotStep from "@/components/onboarding/FeatureChatbotStep";
import FeatureReferencesStep from "@/components/onboarding/FeatureReferencesStep";
import FeatureHikmahStep from "@/components/onboarding/FeatureHikmahStep";
import FeatureAskDeenStep from "@/components/onboarding/FeatureAskDeenStep";
import FeaturePrimersStep from "@/components/onboarding/FeaturePrimersStep";
import AiUsageStep from "@/components/onboarding/AiUsageStep";
import DoneStep from "@/components/onboarding/DoneStep";

// ---- Constants ----

const TOTAL_STEPS = 14;

// Gate steps — Continue is disabled until condition is met
const GATE_STEPS = new Set([0, 1, 2, 3, 4, 5, 12]);

// Footer height constants (dots + button + padding)
const FOOTER_INNER_HEIGHT = 108; // paddingTop(16) + dots(8) + gap(20) + button(52) + gap(12)

// Index of the topics step — POST /onboarding fires when leaving this step
const TOPICS_STEP_INDEX = 5;

// ---- Types ----

type StepKey =
  | "welcome"
  | "auth"
  | "tradition"
  | "goals"
  | "knowledge"
  | "topics"
  | "about"
  | "chatbot"
  | "references"
  | "hikmah"
  | "ask-deen"
  | "primers"
  | "ai-usage"
  | "done";

const STEP_KEYS: StepKey[] = [
  "welcome",
  "auth",
  "tradition",
  "goals",
  "knowledge",
  "topics",
  "about",
  "chatbot",
  "references",
  "hikmah",
  "ask-deen",
  "primers",
  "ai-usage",
  "done",
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  const responsive = useResponsiveLayout();
  const isOnboardingWeb = Platform.OS === "web";
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const { markOnboardingComplete, markPersonalizationComplete, status } = useAuth();

  const flatListRef = useRef<FlatList>(null);

  const [currentStep, setCurrentStep] = useState(0);
  const [introDone, setIntroDone] = useState(false);
  const [tosAccepted, setTosAccepted] = useState(false);
  const [aiAccepted, setAiAccepted] = useState(false);
  // true once the user has successfully authenticated (signed up or signed in)
  const [authenticated, setAuthenticated] = useState(false);

  // Personalization state
  const [tradition, setTradition] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [knowledge, setKnowledge] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Total footer height including safe area
  const footerHeight = FOOTER_INNER_HEIGHT + insets.bottom;

  // ---- Restore partial progress ----
  useEffect(() => {
    getOnboardingState().then((state) => {
      if (isOnboardingWeb) {
        setTosAccepted(false);
        setAiAccepted(false);
        setTradition([]);
        setGoals([]);
        setKnowledge([]);
        setTopics([]);
        saveOnboardingState({
          aiAccepted: false,
          goals: [],
          knowledge: null,
          topics: [],
          tosAccepted: false,
          tradition: null,
        });

        if (state.step > 0) {
          setCurrentStep(state.step);
          setTimeout(() => {
            flatListRef.current?.scrollToIndex({
              index: state.step,
              animated: false,
            });
          }, 50);
        }
        return;
      }

      if (state.tosAccepted) {
        setTosAccepted(true);
      }
      if (state.aiAccepted) setAiAccepted(true);
      if (state.tradition) setTradition([state.tradition]);
      if (state.goals.length > 0) setGoals(state.goals);
      if (state.knowledge) setKnowledge([state.knowledge]);
      if (state.topics.length > 0) setTopics(state.topics);
      if (state.step > 0) {
        setCurrentStep(state.step);
        setTimeout(() => {
          flatListRef.current?.scrollToIndex({ index: state.step, animated: false });
        }, 50);
      }
    });
  }, [isOnboardingWeb]);

  // If the user is already signed in (e.g. resumed after email confirmation), reflect that
  useEffect(() => {
    if (status === "signedIn") setAuthenticated(true);
  }, [status]);

  // ---- Gate logic per step ----
  const isContinueEnabled = useCallback(
    (step: number): boolean => {
      if (step === 0) return tosAccepted;
      if (step === 1) return authenticated;
      if (step === 2) return tradition.length > 0;
      if (step === 3) return goals.length > 0;
      if (step === 4) return knowledge.length > 0;
      if (step === 5) return topics.length > 0 && topics.length <= MAX_TOPICS;
      if (step === 12) return aiAccepted;
      return true;
    },
    [tosAccepted, authenticated, tradition, goals, knowledge, topics, aiAccepted]
  );

  // ---- Navigation ----
  const goToStep = useCallback(
    (next: number) => {
      setCurrentStep(next);
      flatListRef.current?.scrollToIndex({ index: next, animated: true });
      saveOnboardingState({ step: next });
    },
    []
  );

  const handleContinue = useCallback(async () => {
    if (!isContinueEnabled(currentStep)) return;

    // Submit personalization when leaving topics step
    if (currentStep === TOPICS_STEP_INDEX) {
      setSubmitting(true);
      setSubmitError(null);
      try {
        await submitOnboarding({
          tradition: tradition[0],
          goals,
          knowledge_level: knowledge[0],
          topics,
        });
        markPersonalizationComplete();
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn("⚠️ Failed to submit onboarding answers:", msg);
        setSubmitError(
          msg === TOO_MANY_TOPICS_ERROR
            ? t("onboarding.flow.tooManyTopics")
            : t("onboarding.flow.submitFailed")
        );
        setSubmitting(false);
        return;
      }
      setSubmitting(false);
      goToStep(currentStep + 1);
      return;
    }

    if (currentStep === TOTAL_STEPS - 1) {
      await markOnboardingComplete();
      if (status === "signedIn") {
        router.replace("/(tabs)");
      } else {
        router.replace("/login");
      }
      return;
    }

    goToStep(currentStep + 1);
  }, [
    currentStep,
    isContinueEnabled,
    markOnboardingComplete,
    markPersonalizationComplete,
    router,
    status,
    goToStep,
    tradition,
    goals,
    knowledge,
    topics,
    t,
  ]);

  const handleBack = useCallback(() => {
    if (currentStep <= 0 || submitting) return;

    if (isOnboardingWeb && currentStep === 1) {
      setTosAccepted(false);
      saveOnboardingState({ tosAccepted: false });
    }

    goToStep(currentStep - 1);
  }, [currentStep, goToStep, isOnboardingWeb, submitting]);

  const handleTosToggle = useCallback(() => {
    if (isOnboardingWeb && currentStep === 0) {
      if (!tosAccepted) {
        setTosAccepted(true);
        saveOnboardingState({ tosAccepted: true });
      }

      setTimeout(() => {
        goToStep(1);
      }, 160);
      return;
    }

    const next = !tosAccepted;
    setTosAccepted(next);
    saveOnboardingState({ tosAccepted: next });
  }, [currentStep, goToStep, isOnboardingWeb, tosAccepted]);

  const handleAiToggle = useCallback(() => {
    const next = !aiAccepted;
    setAiAccepted(next);
    saveOnboardingState({ aiAccepted: next });

    if (isOnboardingWeb && currentStep === 12 && next) {
      setTimeout(() => {
        goToStep(13);
      }, 160);
    }
  }, [aiAccepted, currentStep, goToStep, isOnboardingWeb]);

  const handleAuthenticated = useCallback(() => {
    setAuthenticated(true);
    goToStep(2);
  }, [goToStep]);

  const handleTraditionChange = useCallback((next: string[]) => {
    setTradition(next);
    saveOnboardingState({ tradition: next[0] ?? null });

    if (isOnboardingWeb && currentStep === 2 && next.length > 0) {
      setTimeout(() => {
        goToStep(3);
      }, 160);
    }
  }, [currentStep, goToStep, isOnboardingWeb]);

  const handleGoalsChange = useCallback((next: string[]) => {
    setGoals(next);
    saveOnboardingState({ goals: next });
  }, []);

  const handleKnowledgeChange = useCallback((next: string[]) => {
    setKnowledge(next);
    saveOnboardingState({ knowledge: next[0] ?? null });

    if (isOnboardingWeb && currentStep === 4 && next.length > 0) {
      setTimeout(() => {
        goToStep(5);
      }, 160);
    }
  }, [currentStep, goToStep, isOnboardingWeb]);

  const handleTopicsChange = useCallback((next: string[]) => {
    setTopics(next);
    setSubmitError(null);
    saveOnboardingState({ topics: next });
  }, []);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index !== null) {
        setCurrentStep(viewableItems[0].index);
      }
    },
    []
  );

  const viewabilityConfig = { viewAreaCoveragePercentThreshold: 50 };

  const continueLabel =
    currentStep === TOTAL_STEPS - 1 ? t("onboarding.flow.enter") : t("common.continue");

  // Translated labels over the fixed English values the backend expects.
  const optionsFor = (question: OnboardingQuestion) =>
    ONBOARDING_OPTIONS[question].map(({ value, key }) => ({
      value,
      label: t(`onboarding.${question}.options.${key}`),
    }));

  // ---- Shared theme props for steps ----
  const themeProps = {
    accentColor: colors.primary,
    textColor: colors.text,
    mutedColor: colors.textSecondary,
    panelColor: colors.panel,
    borderColor: colors.border,
    bgColor: colors.background,
  };

  // Welcome step uses its own dark background; all others use theme bg
  const isWelcomeStep = currentStep === 0;

  // ---- Render each step ----
  // Each step item gets an EXPLICIT height so that flex children (justifyContent:center)
  // have a constrained parent to work against in the horizontal FlatList.
  const renderStep = ({ item }: { item: StepKey }) => {
    const stepStyle = {
      width: SCREEN_WIDTH,
      height: SCREEN_HEIGHT,
      // Native reserves space for the footer; web uses the top progress header.
      paddingBottom: isOnboardingWeb ? insets.bottom + 32 : footerHeight,
    };

    // Themed (non-welcome) steps need dynamic top padding to clear the status bar.
    // Use insets.top (real device safe area) + 16px breathing room.
    const themedStepStyle = {
      paddingTop: isOnboardingWeb
        ? insets.top + WEB_ONBOARDING_PROGRESS_HEIGHT + 24
        : insets.top + 16,
      backgroundColor: colors.background,
    };

    const renderThemedStep = (content: React.ReactNode) => (
      <View style={[stepStyle, themedStepStyle]}>
        <View
          style={[
            styles.stepContent,
            responsive.isDesktop && { maxWidth: responsive.contentMaxWidth },
          ]}
        >
          {content}
        </View>
      </View>
    );

    const getWebActionProps = (
      step: number,
      label: string,
      options: { busy?: boolean; hideWhenDisabled?: boolean } = {}
    ) => {
      const { busy = false, hideWhenDisabled = false } = options;
      const isActionDisabled = !isContinueEnabled(step) || busy;

      if (!isOnboardingWeb || (hideWhenDisabled && isActionDisabled)) {
        return {};
      }

      return {
        actionLabel: label,
        onActionPress: handleContinue,
        actionDisabled: isActionDisabled,
        actionBusy: busy,
      };
    };

    const getWebNextActionProps = (
      step: number,
      label: string,
      options: { busy?: boolean } = {}
    ) =>
      getWebActionProps(step, label, {
        ...options,
        hideWhenDisabled: true,
      });

    switch (item) {
      case "welcome":
        return (
          <View style={stepStyle}>
            <WelcomeStep
              tosAccepted={tosAccepted}
              onTosToggle={handleTosToggle}
            />
          </View>
        );
      case "auth":
        return renderThemedStep(
            <AuthStep onAuthenticated={handleAuthenticated} {...themeProps} />
        );
      case "tradition":
        return renderThemedStep(
            <PersonalizationStep
              title={t("onboarding.tradition.title")}
              helperText={t("onboarding.flow.traditionHelper")}
              options={optionsFor("tradition")}
              selected={tradition}
              onChange={handleTraditionChange}
              {...themeProps}
            />
        );
      case "goals":
        return renderThemedStep(
            <PersonalizationStep
              title={t("onboarding.goals.title")}
              hint={t("onboarding.flow.selectAll")}
              options={optionsFor("goals")}
              selected={goals}
              onChange={handleGoalsChange}
              multi
              {...getWebNextActionProps(3, t("onboarding.flow.next"))}
              {...themeProps}
            />
        );
      case "knowledge":
        return renderThemedStep(
            <PersonalizationStep
              title={t("onboarding.knowledge.title")}
              helperText={t("onboarding.flow.changeAnytime")}
              options={optionsFor("knowledge")}
              selected={knowledge}
              onChange={handleKnowledgeChange}
              {...themeProps}
            />
        );
      case "topics":
        return renderThemedStep(
            <PersonalizationStep
              title={t("onboarding.topics.title")}
              hint={t("onboarding.flow.pickUpTo", { max: MAX_TOPICS })}
              options={optionsFor("topics")}
              selected={topics}
              onChange={handleTopicsChange}
              multi
              max={MAX_TOPICS}
              submitError={submitError}
              {...getWebNextActionProps(5, t("onboarding.flow.next"), { busy: submitting })}
              {...themeProps}
            />
        );
      case "about":
        return renderThemedStep(
            <AboutStep
              accentColor={themeProps.accentColor}
              textColor={themeProps.textColor}
              mutedColor={themeProps.mutedColor}
              {...getWebActionProps(6, t("common.continue"))}
            />
        );
      case "chatbot":
        return renderThemedStep(
            <FeatureChatbotStep
              {...themeProps}
              {...getWebActionProps(7, t("common.continue"))}
            />
        );
      case "references":
        return renderThemedStep(
            <FeatureReferencesStep
              {...themeProps}
              {...getWebActionProps(8, t("common.continue"))}
            />
        );
      case "hikmah":
        return renderThemedStep(
            <FeatureHikmahStep
              {...themeProps}
              {...getWebActionProps(9, t("common.continue"))}
            />
        );
      case "ask-deen":
        return renderThemedStep(
            <FeatureAskDeenStep
              {...themeProps}
              {...getWebActionProps(10, t("common.continue"))}
            />
        );
      case "primers":
        return renderThemedStep(
            <FeaturePrimersStep
              {...themeProps}
              {...getWebActionProps(11, t("common.continue"))}
            />
        );
      case "ai-usage":
        return renderThemedStep(
            <AiUsageStep
              aiAccepted={aiAccepted}
              onAiToggle={handleAiToggle}
              {...themeProps}
            />
        );
      case "done":
        return renderThemedStep(
            <DoneStep
              accentColor={themeProps.accentColor}
              textColor={themeProps.textColor}
              mutedColor={themeProps.mutedColor}
              {...getWebActionProps(13, t("onboarding.flow.enter"))}
            />
        );
    }
  };

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: isWelcomeStep ? "#0d1a14" : colors.background },
      ]}
    >
      <FlatList
        ref={flatListRef}
        data={STEP_KEYS}
        keyExtractor={(item) => item}
        renderItem={renderStep}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={!GATE_STEPS.has(currentStep)}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        getItemLayout={(_, index) => ({
          length: SCREEN_WIDTH,
          offset: SCREEN_WIDTH * index,
          index,
        })}
        initialNumToRender={2}
        maxToRenderPerBatch={2}
        windowSize={3}
        style={styles.list}
      />

      {isOnboardingWeb && (
        <OnboardingWebProgressHeader
          accentColor={colors.primary}
          backgroundColor={colors.background}
          borderColor={isWelcomeStep ? "rgba(255,255,255,0.10)" : colors.border}
          currentStep={currentStep}
          disabled={submitting}
          isWelcomeStep={isWelcomeStep}
          mutedColor={colors.textSecondary}
          onBack={handleBack}
          textColor={colors.text}
          totalSteps={TOTAL_STEPS}
        />
      )}

      {/* Footer overlays the pager via position:absolute — this is why steps need paddingBottom */}
      {!isOnboardingWeb && (
        <View
          style={[
            styles.footer,
            {
              paddingBottom: insets.bottom + 16,
              backgroundColor: isWelcomeStep
                ? "rgba(10,15,12,0.85)"
                : colors.background,
              borderTopColor: isWelcomeStep
                ? "rgba(255,255,255,0.08)"
                : colors.border,
            },
          ]}
        >
          <OnboardingFooter
            totalSteps={TOTAL_STEPS}
            currentStep={currentStep}
            onContinue={handleContinue}
            disabled={!isContinueEnabled(currentStep)}
            busy={submitting}
            label={continueLabel}
            accentColor={colors.primary}
            dimColor={isWelcomeStep ? "rgba(255,255,255,0.25)" : colors.border}
          />
        </View>
      )}

      {!introDone && <OnboardingIntro onComplete={() => setIntroDone(true)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
  },
  stepContent: {
    flex: 1,
    width: "100%",
    alignSelf: "center",
  },
});
