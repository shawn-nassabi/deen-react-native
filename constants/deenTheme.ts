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
  // Layered charcoal-green rather than near-black: page, cards and raised
  // pieces each sit a visible step apart.
  bg: "#111B18",
  bgRaised: "#172420",
  glow: "#12B886",
  glowOpacity: 0.32,
  glowSoft: "#0B6E52",
  glowSoftOpacity: 0.55,
  glowCool: "#0E8C86",
  glowWarm: "#4FA86A",
  pattern: "#7FE8C4",
  patternOpacity: 0.035,

  surface: "#1C2B26",
  surfaceStrong: "#1F302A",
  surfaceRaised: "#273A33",
  border: "rgba(255,255,255,0.08)",
  borderStrong: "rgba(255,255,255,0.15)",

  text: "#F4FAF7",
  textSecondary: "#B3C7BF",
  textMuted: "#91A69D",
  heading: "#F4FAF7",

  accent: "#43F5BC",
  accentText: "#032118",
  accentSoft: "rgba(67,245,188,0.12)",
  emerald: "#064E3B",
  emeraldTop: "#1D5A45",
  emeraldBottom: "#143F31",
  userBubble: "#26493C",
  userBubbleText: "#F4FAF7",
  composer: "#1F302A",

  logo: "#7FF0C8",
  danger: "#F59E8B",
  dangerSoft: "rgba(245,158,139,0.12)",

  tabBarTint: "#0A1210",
  tabActive: "#061611",
  tabInactive: "rgba(244,250,247,0.7)",
  tabActiveBg: "#43F5BC",

  statusBar: "light",
};

export const DeenLight: DeenTheme = {
  scheme: "light",
  // Soft neutral grey canvas with white cards; the logo's green is the one
  // bright colour.
  bg: "#ECEEED",
  bgRaised: "#F4F5F4",
  glow: "#5BB996",
  glowOpacity: 0.16,
  glowSoft: "#CFEADF",
  glowSoftOpacity: 0.45,
  glowCool: "#BFE3DA",
  glowWarm: "#DCEFD0",
  pattern: "#2E8B68",
  patternOpacity: 0.025,

  surface: "#FFFFFF",
  surfaceStrong: "#FFFFFF",
  surfaceRaised: "#E3E6E4",
  border: "rgba(20,30,26,0.05)",
  borderStrong: "rgba(20,30,26,0.10)",

  text: "#141917",
  textSecondary: "#4F5854",
  textMuted: "#5F6864", // ≥4.5:1 on bg
  heading: "#0F1412",

  accent: "#1B7F5B", // white text on it ≥4.5:1
  accentText: "#FFFFFF",
  accentSoft: "rgba(91,185,150,0.16)",
  emerald: "#1B7F5B",
  emeraldTop: "#23855F",
  emeraldBottom: "#176C4D",
  userBubble: "#E1E4E2",
  userBubbleText: "#141917",
  composer: "#FFFFFF",

  logo: "#5BB996",
  danger: "#C2492F",
  dangerSoft: "rgba(194,73,47,0.08)",

  tabBarTint: "#2A2E2C",
  tabActive: "#141917",
  tabInactive: "rgba(255,255,255,0.85)",
  tabActiveBg: "#FFFFFF",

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
  card: 26,
  field: 24,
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
