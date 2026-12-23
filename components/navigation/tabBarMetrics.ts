/**
 * Shared measurements for the floating glass tab bar, so screens can pad their
 * scroll content to stay clear of it.
 */

export const TAB_BAR_HEIGHT = 64;
export const TAB_BAR_SIDE_INSET = 20;

/** Distance from the bottom of the screen to the bottom edge of the tab bar. */
export function getTabBarBottomOffset(bottomInset: number): number {
  return Math.max(bottomInset, 12) + 8;
}

/** Bottom padding a scroll view needs so its last item clears the tab bar. */
export function getTabBarClearance(bottomInset: number, gap = 24): number {
  return TAB_BAR_HEIGHT + getTabBarBottomOffset(bottomInset) + gap;
}
