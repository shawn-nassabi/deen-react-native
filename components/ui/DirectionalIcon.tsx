/**
 * An Ionicons arrow that follows the reading direction. Icon glyphs are not
 * mirrored in a right-to-left layout, so "forward" would point backwards there.
 * Use it for arrows that mean back, next or open, not for up and down.
 */
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { I18nManager, StyleSheet } from "react-native";

type DirectionalIconProps = ComponentProps<typeof Ionicons>;

export default function DirectionalIcon({ style, ...props }: DirectionalIconProps) {
  if (!I18nManager.isRTL) return <Ionicons {...props} style={style} />;

  // Mirror last, so an icon that is also rotated leans the other way too.
  const own = StyleSheet.flatten(style)?.transform;
  const transform = [{ scaleX: -1 }, ...(Array.isArray(own) ? own : [])];
  return <Ionicons {...props} style={[style, { transform }]} />;
}
