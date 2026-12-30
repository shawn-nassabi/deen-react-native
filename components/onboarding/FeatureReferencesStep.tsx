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

export default function FeatureReferencesStep(props: Props) {
  const { t } = useTranslation();

  return (
    <FeatureStepLayout
      title={t("onboarding.features.references.title")}
      subtitle={t("onboarding.features.references.subtitle")}
      images={[
        require("@/assets/images/ss_and_icon/reference_lookup_search.png"),
        require("@/assets/images/ss_and_icon/reference_lookup_scroll.png"),
      ]}
      bullets={[
        t("onboarding.features.references.bullet1"),
        t("onboarding.features.references.bullet2"),
        t("onboarding.features.references.bullet3"),
      ]}
      {...props}
    />
  );
}
