/**
 * Answer choices for the onboarding personalization steps, shared by
 * app/onboarding.tsx and app/personalize.tsx.
 *
 * `value` is what gets stored and sent to the backend, so it must stay in
 * English whatever the app language. `key` names the translated label shown on
 * screen, under onboarding.<step>.options.
 */

export interface OnboardingOption {
  value: string;
  key: string;
}

export type OnboardingQuestion = "tradition" | "goals" | "knowledge" | "topics";

export const MAX_TOPICS = 3;

export const ONBOARDING_OPTIONS: Record<OnboardingQuestion, OnboardingOption[]> = {
  tradition: [
    { value: "Twelver Shia (Ja'fari)", key: "twelverShia" },
    { value: "Sunni (General)", key: "sunni" },
    { value: "Other Muslim", key: "otherMuslim" },
    { value: "Non-Muslim", key: "nonMuslim" },
    { value: "I'm not sure", key: "notSure" },
    { value: "Prefer not to say", key: "preferNotToSay" },
  ],
  goals: [
    {
      value: "I want a structured learning path and don't know where to start",
      key: "structuredPath",
    },
    { value: "I want reliable answers with sources", key: "reliableAnswers" },
    { value: "I'm interested in something specific right now", key: "specificInterest" },
    { value: "Just general curiosity", key: "curiosity" },
  ],
  knowledge: [
    { value: "Just starting", key: "justStarting" },
    { value: "Beginner", key: "beginner" },
    { value: "Advanced", key: "advanced" },
    { value: "I'm not sure", key: "notSure" },
    { value: "Prefer not to say", key: "preferNotToSay" },
  ],
  topics: [
    { value: "Beliefs (Aqa'id)", key: "beliefs" },
    { value: "History (Seerah, Imams, events)", key: "history" },
    { value: "Qur'an & Tafsir", key: "quran" },
    { value: "Hadith & Narrations", key: "hadith" },
    { value: "Akhlaq / Spiritual growth", key: "akhlaq" },
    { value: "Duas & Ziyarat", key: "duas" },
    { value: "Contemporary questions", key: "contemporary" },
    { value: "Hawza-style study / deeper dives", key: "hawza" },
    { value: "I'm not sure yet", key: "notSure" },
  ],
};
