/**
 * Helpers for scripts that need special typography handling.
 *
 * Arabic-script text (Arabic, Farsi, Urdu) is cursive: letters join to their
 * neighbours. Any letterSpacing breaks those joins, so labels styled with
 * tracking must drop it when they render Arabic-script text.
 */

import type { ReactNode } from "react";
import type { TextStyle } from "react-native";

// Arabic, Arabic Supplement, Arabic Extended-A, Presentation Forms A and B.
const ARABIC_SCRIPT =
  /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

/** True when the string, or any string inside the children, has Arabic-script characters. */
export function containsArabicScript(children: ReactNode): boolean {
  if (typeof children === "string") return ARABIC_SCRIPT.test(children);
  if (Array.isArray(children)) return children.some(containsArabicScript);
  return false;
}

/** Style override that keeps Arabic-script letters joined. Apply last. */
export const ARABIC_SAFE_TEXT: TextStyle = { letterSpacing: 0 };
