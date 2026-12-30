/**
 * Locale to format dates with, so they match the app language and not the
 * phone's. When both are the same language, the phone's own regional format
 * is kept (e.g. en-GB). Always the Gregorian calendar.
 */
import type { LanguageCode } from "@/utils/languageConfig";

export function dateLocale(languageCode: LanguageCode): string {
  const device = Intl.DateTimeFormat().resolvedOptions().locale;
  const locale = device.split("-")[0] === languageCode ? device.split("-u-")[0] : languageCode;
  return `${locale}-u-ca-gregory`;
}
