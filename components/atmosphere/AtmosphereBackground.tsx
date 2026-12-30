/**
 * Atmospheric page background.
 *
 * Light enters from the upper-left corner and diffuses down and across the
 * screen. It is built from several radial layers with different positions,
 * sizes and slightly different green temperatures (a cool teal, the core
 * emerald, a warmer yellow-green), then a vertical falloff settles everything
 * into the near-black base over the lower half. Each layer uses many soft
 * stops so no gradient edge is visible.
 *
 * A barely visible Islamic lattice sits only inside the brightest region and
 * fades out with the light.
 */
import React from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, {
  Defs,
  G,
  LinearGradient,
  Mask,
  Path,
  Pattern,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { useDeenTheme } from "@/hooks/use-deen-theme";

/** Eased falloff: opacity multipliers for a soft, edge-free radial fade. */
const FALLOFF = [
  [0, 1],
  [0.18, 0.82],
  [0.36, 0.56],
  [0.54, 0.32],
  [0.72, 0.14],
  [0.88, 0.04],
  [1, 0],
] as const;

function SoftRadial({
  id,
  color,
  opacity,
  cx,
  cy,
  rx,
  ry,
}: {
  id: string;
  color: string;
  opacity: number;
  cx: string;
  cy: string;
  rx: string;
  ry: string;
}) {
  return (
    <RadialGradient id={id} cx={cx} cy={cy} rx={rx} ry={ry} fx={cx} fy={cy}>
      {FALLOFF.map(([o, m]) => (
        <Stop key={o} offset={o} stopColor={color} stopOpacity={opacity * m} />
      ))}
    </RadialGradient>
  );
}

/** One lattice tile: an eight-pointed star with links to its neighbours. */
const TILE = 64;
function starPath(size: number) {
  const c = size / 2;
  const r = size * 0.28;
  const sq = (angle: number) =>
    "M" +
    [0, 1, 2, 3]
      .map((i) => {
        const a = angle + (i * Math.PI) / 2;
        return `${(c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a)).toFixed(2)}`;
      })
      .join("L") +
    "Z";
  return `${sq(Math.PI / 4)} ${sq(0)} M0,${c}H${c - r} M${c + r},${c}H${size} M${c},0V${c - r} M${c},${c + r}V${size}`;
}

interface AtmosphereBackgroundProps {
  /**
   * "full" (Home): the whole lit composition with the lattice.
   * "quiet" (reading screens like Chat): one soft glow behind the header only,
   * so long text sits on calm, near-black ground.
   */
  variant?: "full" | "quiet";
}

export default function AtmosphereBackground({ variant = "full" }: AtmosphereBackgroundProps) {
  const t = useDeenTheme();
  const { width, height } = useWindowDimensions();
  const dark = t.scheme === "dark";

  if (variant === "quiet") {
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }]}>
        <Svg width={width} height={height}>
          <Defs>
            <SoftRadial id="qmain" color={t.glow} opacity={t.glowOpacity * 0.7} cx="18%" cy="-4%" rx="95%" ry="24%" />
            <SoftRadial id="qcool" color={t.glowCool} opacity={t.glowOpacity * 0.35} cx="82%" cy="0%" rx="60%" ry="16%" />
          </Defs>
          <Rect width={width} height={height} fill="url(#qmain)" />
          <Rect width={width} height={height} fill="url(#qcool)" />
        </Svg>
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }]}>
      <Svg width={width} height={height}>
        <Defs>
          {/* Main light: anchored just outside the upper-left corner */}
          <SoftRadial id="main" color={t.glow} opacity={t.glowOpacity} cx="4%" cy="-2%" rx="105%" ry="52%" />
          {/* Cool teal haze drifting right, behind the header */}
          <SoftRadial id="cool" color={t.glowCool} opacity={t.glowOpacity * 0.55} cx="78%" cy="6%" rx="70%" ry="30%" />
          {/* Deep emerald body of light reaching down behind the input */}
          <SoftRadial id="deep" color={t.glowSoft} opacity={t.glowSoftOpacity} cx="22%" cy="30%" rx="95%" ry="34%" />
          {/* A faint warmer note low on the left so the green isn't uniform */}
          <SoftRadial id="warm" color={t.glowWarm} opacity={t.glowOpacity * 0.22} cx="-6%" cy="44%" rx="55%" ry="22%" />
          {/* Bright, small core at the light source */}
          <SoftRadial id="core" color={t.glow} opacity={t.glowOpacity * 0.6} cx="12%" cy="2%" rx="48%" ry="17%" />

          {/* Settles the lower half into the base tone */}
          <LinearGradient id="falloff" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={t.bg} stopOpacity={0} />
            <Stop offset="0.38" stopColor={t.bg} stopOpacity={0} />
            <Stop offset="0.62" stopColor={t.bg} stopOpacity={dark ? 0.55 : 0.45} />
            <Stop offset="0.85" stopColor={t.bg} stopOpacity={dark ? 0.9 : 0.8} />
            <Stop offset="1" stopColor={t.bg} stopOpacity={1} />
          </LinearGradient>

          {/* Pattern shows only where the light is strongest */}
          <RadialGradient id="patternFade" cx="10%" cy="0%" rx="80%" ry="40%" fx="10%" fy="0%">
            <Stop offset="0" stopColor="#fff" stopOpacity={1} />
            <Stop offset="0.4" stopColor="#fff" stopOpacity={0.55} />
            <Stop offset="0.75" stopColor="#fff" stopOpacity={0.12} />
            <Stop offset="1" stopColor="#fff" stopOpacity={0} />
          </RadialGradient>
          <Mask id="patternMask">
            <Rect width={width} height={height} fill="url(#patternFade)" />
          </Mask>
          <Pattern id="lattice" patternUnits="userSpaceOnUse" width={TILE} height={TILE}>
            <Path d={starPath(TILE)} stroke={t.pattern} strokeWidth={0.6} fill="none" />
          </Pattern>
        </Defs>

        <Rect width={width} height={height} fill="url(#deep)" />
        <Rect width={width} height={height} fill="url(#warm)" />
        <Rect width={width} height={height} fill="url(#main)" />
        <Rect width={width} height={height} fill="url(#cool)" />
        <Rect width={width} height={height} fill="url(#core)" />
        <G mask="url(#patternMask)" opacity={t.patternOpacity}>
          <Rect width={width} height={height} fill="url(#lattice)" />
        </G>
        <Rect width={width} height={height} fill="url(#falloff)" />
      </Svg>
    </View>
  );
}
