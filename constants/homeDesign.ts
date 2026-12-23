/**
 * Design tokens for the redesigned Home screen and its sidebar drawer.
 * Sampled from the Nov 2026 Home / Sidebar Drawer design files so both
 * surfaces share one palette and corner language.
 */

export const HomeColors = {
  page: "#ffffff",
  ink: "#101313",
  inkSoft: "#424746",
  muted: "#6b7270",
  placeholder: "#8f8585",
  green: "#1b8a67",
  greenPressed: "#15745a",
  greenDeep: "#065342",
  mint: "#e7f5f1",
  mintStrong: "#d3ebe3",
  card: "#f7f9f8",
  border: "#d5dbd9",
  borderStrong: "#c5cdca",
  answerBorder: "#9cc4b8",
  divider: "#e3e3e3",
  menuIcon: "#5f6362",
  tabActive: "#007af1",
  focus: "#007af1",
  backdrop: "rgba(0,0,0,0.4)",
  correct: "#1b8a67",
  incorrect: "#c2410c",
  incorrectBg: "#fff4ed",
} as const;

export const HomeRadii = {
  card: 18,
  pill: 999,
  chip: 12,
} as const;

/**
 * Type pairing for Home's smaller text. Large headings keep the heavy system
 * font from the design; smaller text uses a warm serif italic for personal
 * touches and Montserrat (the brand font) for functional labels.
 */
export const HomeFonts = {
  serifItalic: "Lora_400Regular_Italic",
  serifItalicMedium: "Lora_500Medium_Italic",
  sans: "Montserrat_400Regular",
  sansMedium: "Montserrat_500Medium",
  sansSemiBold: "Montserrat_600SemiBold",
  sansBold: "Montserrat_700Bold",
} as const;
