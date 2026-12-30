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

export default function FeatureAskDeenStep(props: Props) {
  const { t } = useTranslation();

  return (
    <FeatureStepLayout
      title={t("onboarding.features.askDeen.title")}
      subtitle={t("onboarding.features.askDeen.subtitle")}
      images={[
        require("@/assets/images/ss_and_icon/lesson_ask_deen_button_usage.png"),
        require("@/assets/images/ss_and_icon/ask_deen_elaboration_view.png"),
      ]}
      bullets={[
        t("onboarding.features.askDeen.bullet1"),
        t("onboarding.features.askDeen.bullet2"),
        t("onboarding.features.askDeen.bullet3"),
      ]}
      {...props}
    />
  );
}
