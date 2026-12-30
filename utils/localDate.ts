/**
 * Calendar dates as the user sees them on this device.
 */

/** The device's local date as YYYY-MM-DD (not UTC, unlike toISOString). */
export function localDateString(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
