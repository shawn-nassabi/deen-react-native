/**
 * GlassSurface — Apple Liquid Glass where available, blur everywhere else.
 *
 * iOS 26+: renders expo-glass-effect's GlassView (the system Liquid Glass
 * material, which refracts and adapts to the content behind it).
 * Older iOS, Android and web: falls back to PlatformBlurView.
 *
 * `fallbackStyle` is applied only on the fallback path. Use it for the tinted
 * background and border that a plain blur needs but real glass should not have.
 */
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import React from "react";
import { type StyleProp, type ViewStyle } from "react-native";

import PlatformBlurView from "@/components/ui/PlatformBlurView";
import { useColorScheme } from "@/hooks/use-color-scheme";

const HAS_LIQUID_GLASS = isLiquidGlassAvailable();

interface GlassSurfaceProps {
  style?: StyleProp<ViewStyle>;
  fallbackStyle?: StyleProp<ViewStyle>;
  fallbackIntensity?: number;
  /** "regular" for bars and controls, "clear" for media-heavy backgrounds. */
  glassStyle?: "regular" | "clear";
  /** Lets the glass react to touches (for buttons and inputs). */
  interactive?: boolean;
  tintColor?: string;
  pointerEvents?: "auto" | "none" | "box-none" | "box-only";
  children?: React.ReactNode;
}

export function hasLiquidGlass() {
  return HAS_LIQUID_GLASS;
}

export default function GlassSurface({
  style,
  fallbackStyle,
  fallbackIntensity = 72,
  glassStyle = "regular",
  interactive = false,
  tintColor,
  pointerEvents,
  children,
}: GlassSurfaceProps) {
  const colorScheme = useColorScheme();

  if (HAS_LIQUID_GLASS) {
    return (
      <GlassView
        glassEffectStyle={glassStyle}
        isInteractive={interactive}
        tintColor={tintColor}
        colorScheme={colorScheme === "dark" ? "dark" : "light"}
        pointerEvents={pointerEvents}
        style={style}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <PlatformBlurView
      intensity={fallbackIntensity}
      tint={colorScheme === "dark" ? "dark" : "light"}
      pointerEvents={pointerEvents}
      style={[style, fallbackStyle]}
    >
      {children}
    </PlatformBlurView>
  );
}
