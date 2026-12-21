/**
 * Deen visual language (Dec 2026 direction): deep emerald atmosphere with
 * diffused top lighting, restrained translucent surfaces and mint actions.
 *
 * One token set per scheme; both share the same structure so every screen can
 * switch themes without layout changes. Read them with `useDeenTheme()`.
 */

export interface DeenTheme {
  scheme: "dark" | "light";
  /** Page base and the slightly lifted tone the lighting fades into. */
  bg: string;
  bgRaised: string;
  /** Lighting: core glow colour, its opacity, and the secondary side glow. */
  glow: string;
  glowOpacity: number;
  glowSoft: string;
  glowSoftOpacity: number;
  /** Cooler teal and warmer yellow-green tints for temperature variation. */
  glowCool: string;
  glowWarm: string;
  /** Faint geometric pattern inside the lit area. */
  pattern: string;
  patternOpacity: number;

  surface: string; // translucent card surface
  surfaceStrong: string; // input and featured card surface
  surfaceRaised: string; // answer chips, pills
  border: string;
  borderStrong: string;

  text: string;
  textSecondary: string;
  textMuted: string;
  heading: string; // large headings (white in dark, deep emerald in light)

  accent: string; // luminous mint: primary actions, selection
  accentText: string; // text on accent
  accentSoft: string; // mint wash for selected states
  emerald: string; // deep emerald for featured surfaces
  emeraldTop: string; // featured card gradient top
  emeraldBottom: string; // featured card gradient bottom
  userBubble: string; // the person's own chat messages
  userBubbleText: string;
  composer: string; // chat composer: translucent charcoal-green

  logo: string;
  danger: string;
  dangerSoft: string;

  tabBarTint: string;
  tabActive: string;
  tabInactive: string;
  tabActiveBg: string;

  statusBar: "light" | "dark";
}

export const DeenDark: DeenTheme = {
  scheme: "dark",
  bg: "#030B08",
  bgRaised: "#071A14",
  glow: "#12B886",
  glowOpacity: 0.5,
  glowSoft: "#0B6E52",
  glowSoftOpacity: 0.55,
  glowCool: "#0E8C86",
  glowWarm: "#4FA86A",
  pattern: "#7FE8C4",
  patternOpacity: 0.035,

  surface: "rgba(13,36,28,0.55)",
  surfaceStrong: "rgba(9,28,22,0.5)",
  surfaceRaised: "rgba(255,255,255,0.05)",
  border: "rgba(255,255,255,0.07)",
  borderStrong: "rgba(255,255,255,0.13)",

  text: "#F4FAF7",
  textSecondary: "#A0B8AE",
  textMuted: "#7E978D",
  heading: "#F4FAF7",

  accent: "#43F5BC",
  accentText: "#032118",
  accentSoft: "rgba(67,245,188,0.12)",
  emerald: "#064E3B",
  emeraldTop: "#0B3B2D",
  emeraldBottom: "#06231B",
  userBubble: "#0B3528",
  userBubbleText: "#F4FAF7",
  composer: "rgba(14,26,22,0.92)",

  logo: "#7FF0C8",
  danger: "#F59E8B",
  dangerSoft: "rgba(245,158,139,0.12)",

  tabBarTint: "rgba(6,22,17,0.55)",
  tabActive: "#43F5BC",
  tabInactive: "rgba(244,250,247,0.55)",
  tabActiveBg: "transparent",

  statusBar: "light",
};

export const DeenLight: DeenTheme = {
  scheme: "light",
  bg: "#FAF8F2",
  bgRaised: "#F3F1E8",
  glow: "#62D6AE",
  glowOpacity: 0.36,
  glowSoft: "#B5EBD6",
  glowSoftOpacity: 0.6,
  glowCool: "#8ADCD6",
  glowWarm: "#C9E7A8",
  pattern: "#0B6B4F",
  patternOpacity: 0.04,

  surface: "rgba(255,255,255,0.62)",
  surfaceStrong: "rgba(255,255,255,0.66)",
  surfaceRaised: "rgba(255,255,255,0.85)",
  border: "rgba(6,78,59,0.10)",
  borderStrong: "rgba(6,78,59,0.18)",

  text: "#0E2A20",
  textSecondary: "#4E6B60",
  textMuted: "#7D9389",
  heading: "#064E3B",

  accent: "#0F9F72",
  accentText: "#FFFFFF",
  accentSoft: "rgba(15,159,114,0.10)",
  emerald: "#0B5D45",
  emeraldTop: "#0E6A4F",
  emeraldBottom: "#07412F",
  userBubble: "#0B5D45",
  userBubbleText: "#FFFFFF",
  composer: "rgba(255,255,255,0.94)",

  logo: "#0E8A63",
  danger: "#B4442C",
  dangerSoft: "rgba(180,68,44,0.08)",

  tabBarTint: "rgba(255,255,255,0.55)",
  tabActive: "#0B7A58",
  tabInactive: "rgba(14,42,32,0.55)",
  tabActiveBg: "transparent",

  statusBar: "dark",
};

/**
 * Type scale. Uses the platform system face (SF Pro on iOS, Roboto on
 * Android): neutral, tightly drawn, and native-feeling. Sizes follow iOS
 * text styles; letter spacing tightens as size grows, as SF Pro does.
 */
export const DeenType = {
  greeting: { fontSize: 19, lineHeight: 24, fontWeight: "400", letterSpacing: -0.2 },
  display: { fontSize: 31, lineHeight: 36, fontWeight: "600", letterSpacing: -0.9 },
  section: { fontSize: 19, lineHeight: 24, fontWeight: "600", letterSpacing: -0.4 },
  cardTitle: { fontSize: 18, lineHeight: 23, fontWeight: "600", letterSpacing: -0.35 },
  body: { fontSize: 16, lineHeight: 22, fontWeight: "400", letterSpacing: -0.25 },
  bodyMedium: { fontSize: 15, lineHeight: 20, fontWeight: "500", letterSpacing: -0.2 },
  meta: { fontSize: 13.5, lineHeight: 18, fontWeight: "400", letterSpacing: -0.1 },
  label: { fontSize: 15, lineHeight: 20, fontWeight: "600", letterSpacing: -0.2 },
  tab: { fontSize: 10.5, lineHeight: 13, fontWeight: "500", letterSpacing: 0 },
} as const;

/** Restrained corners: soft, not pill-shaped, except true pills. */
export const DeenRadii = {
  card: 20,
  field: 19,
  chip: 11,
  pill: 999,
} as const;

/** Spacing rhythm (4pt grid) and the page gutter. */
export const DeenSpace = {
  gutter: 20,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;
