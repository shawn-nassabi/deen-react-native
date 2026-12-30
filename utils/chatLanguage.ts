import { LANGUAGES, type LanguageCode } from "@/utils/languageConfig";

// Chat language follows the app-wide language preference; values are the
// backend `language` field (apiCode) for each supported app language.
export type ChatLanguage = string;

export const CHAT_LANGUAGES: { value: ChatLanguage; label: string }[] =
  LANGUAGES.map((lang) => ({ value: lang.apiCode, label: lang.nativeName }));

export function getChatLanguageLabel(language: ChatLanguage) {
  return (
    CHAT_LANGUAGES.find((item) => item.value === language)?.label ?? language
  );
}

export function languageCodeForChatLanguage(
  language: ChatLanguage
): LanguageCode | undefined {
  return LANGUAGES.find((lang) => lang.apiCode === language)?.code;
}
