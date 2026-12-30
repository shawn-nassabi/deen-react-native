import React from "react";
import { useTranslation } from "react-i18next";
import FeatureStepLayout from "./FeatureStepLayout";
import { OnboardingActionProps } from "./onboardingActionProps";

interface Props extends OnboardingActionProps {
  accentColor: string;
  textColor: string;
  mutedColor: string;
  panelColor: string;
  borderColor: string;
}

export default function FeaturePrimersStep(props: Props) {
  const { t } = useTranslation();

  return (
    <FeatureStepLayout
      title={t("onboarding.features.primers.title")}
      subtitle={t("onboarding.features.primers.subtitle")}
      images={[
        require("@/assets/images/ss_and_icon/personalized_primers_in_lesson.png"),
        require("@/assets/images/ss_and_icon/lesson_quiz_view.png"),
      ]}
      bullets={[
        t("onboarding.features.primers.bullet1"),
        t("onboarding.features.primers.bullet2"),
        t("onboarding.features.primers.bullet3"),
      ]}
      {...props}
    />
  );
}
