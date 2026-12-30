/**
 * Reference search history, kept on the device.
 *
 * Powers the Library home screen: "Pick up where you left off" (the last
 * search and how many references it found) and "Recent searches".
 */
import AsyncStorage from "@react-native-async-storage/async-storage";

const HISTORY_KEY = "deen:references:history:v1";
const MAX_ENTRIES = 8;

export interface ReferenceSearchEntry {
  query: string;
  /** Total Shia + Sunni references found, or null if the search failed. */
  resultCount: number | null;
  searchedAt: number;
}

export async function loadReferenceHistory(): Promise<ReferenceSearchEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.warn("⚠️ Failed to load reference history:", e);
    await AsyncStorage.removeItem(HISTORY_KEY).catch(() => {});
    return [];
  }
}

/** Adds a search to the front of the history, replacing any repeat of it. */
export async function addReferenceSearch(
  entry: ReferenceSearchEntry
): Promise<ReferenceSearchEntry[]> {
  const key = entry.query.trim().toLowerCase();
  const existing = await loadReferenceHistory();
  const next = [
    entry,
    ...existing.filter((e) => e.query.trim().toLowerCase() !== key),
  ].slice(0, MAX_ENTRIES);
  try {
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch (e) {
    console.warn("⚠️ Failed to save reference history:", e);
  }
  return next;
}

export async function clearReferenceHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(HISTORY_KEY);
  } catch (e) {
    console.warn("⚠️ Failed to clear reference history:", e);
  }
}
