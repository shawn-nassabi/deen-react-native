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

export default function FeatureHikmahStep(props: Props) {
  const { t } = useTranslation();

  return (
    <FeatureStepLayout
      title={t("onboarding.features.hikmah.title")}
      subtitle={t("onboarding.features.hikmah.subtitle")}
      images={[
        require("@/assets/images/ss_and_icon/hikmah_tree_view.png"),
        require("@/assets/images/ss_and_icon/hikmah_tree_lessons.png"),
      ]}
      bullets={[
        t("onboarding.features.hikmah.bullet1"),
        t("onboarding.features.hikmah.bullet2"),
        t("onboarding.features.hikmah.bullet3"),
      ]}
      {...props}
    />
  );
}
