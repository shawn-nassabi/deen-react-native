/**
 * The Deen palette under the older `Colors[scheme]` key names, so components
 * written against constants/theme.ts can move to the new look without a
 * rewrite. Keys are hex where callers append alpha suffixes (e.g. primary + "15").
 */
import { useMemo } from "react";

import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useDeenTheme } from "@/hooks/use-deen-theme";

export function useDeenLegacyColors() {
  const scheme = useColorScheme();
  const deen = useDeenTheme();
  return useMemo(
    () => ({
      ...Colors[scheme],
      background: deen.bg,
      panel: deen.bgRaised,
      panel2: deen.surfaceRaised,
      hoverBg: deen.surfaceRaised,
      border: deen.border,
      text: deen.text,
      textSecondary: deen.textSecondary,
      muted: deen.textMuted,
      primary: deen.accent,
    }),
    [scheme, deen]
  );
}
