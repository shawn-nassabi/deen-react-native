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

export default function FeatureChatbotStep(props: Props) {
  const { t } = useTranslation();

  return (
    <FeatureStepLayout
      title={t("onboarding.features.chatbot.title")}
      subtitle={t("onboarding.features.chatbot.subtitle")}
      images={[
        require("@/assets/images/ss_and_icon/deen_chatbot_into.png"),
        require("@/assets/images/ss_and_icon/chatbot_qna.png"),
      ]}
      bullets={[
        t("onboarding.features.chatbot.bullet1"),
        t("onboarding.features.chatbot.bullet2"),
        t("onboarding.features.chatbot.bullet3"),
      ]}
      {...props}
    />
  );
}
