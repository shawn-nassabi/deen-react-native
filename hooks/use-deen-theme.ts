import { DeenDark, DeenLight, type DeenTheme } from "@/constants/deenTheme";
import { useColorScheme } from "@/hooks/use-color-scheme";

/** Deen design tokens for the current light/dark preference. */
export function useDeenTheme(): DeenTheme {
  return useColorScheme() === "dark" ? DeenDark : DeenLight;
}
