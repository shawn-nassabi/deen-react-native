/**
 * Text alignment helper for RTL languages.
 *
 * On iOS (Fabric) and Android, React Native swaps textAlign "left" and "right"
 * when the native layout direction is RTL (I18nManager.isRTL after forceRTL).
 * So `textAlign: "right"` lands on the physical left in an RTL layout, and the
 * default ("auto") follows the device locale rather than the app language.
 * Web uses physical values.
 */
import { I18nManager, Platform } from "react-native";

/** textAlign value that puts text on the reading-start side for the app language. */
export function startTextAlign(isRTL: boolean): "left" | "right" {
  const physical = isRTL ? "right" : "left";
  if (Platform.OS === "web" || !I18nManager.isRTL) return physical;
  // Native RTL layout: React Native flips the value, so pass the opposite.
  return physical === "right" ? "left" : "right";
}
