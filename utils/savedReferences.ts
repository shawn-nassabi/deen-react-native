/**
 * Saved references: hadith and Quran/tafsir results the person bookmarks in
 * the Library. Stored on the device in AsyncStorage. Listeners let every
 * open screen (Library results, the Saved list) update together.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

const KEY = "deen:savedReferences:v1";

export interface SavedReference {
  id: string;
  /** The reference exactly as the search returned it. */
  reference: Record<string, unknown>;
  sect: "shia" | "sunni";
  savedAt: number;
}

let cache: SavedReference[] | null = null;
const listeners = new Set<(items: SavedReference[]) => void>();

/** Stable id from the fields that identify a reference. */
export function referenceId(ref: Record<string, unknown>): string {
  const pick = (k: string) => (ref[k] == null ? "" : String(ref[k]).trim());
  return [
    pick("type"),
    pick("collection"),
    pick("book_title"),
    pick("hadith_no"),
    pick("hadith_id"),
    pick("surah_name"),
    pick("verses_covered") || pick("starting_verse"),
    pick("title"),
    (pick("text") || pick("quran_translation")).slice(0, 80),
  ].join("|");
}

async function load(): Promise<SavedReference[]> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as SavedReference[]) : [];
  } catch (error) {
    console.warn("Saved references: could not load", error);
    cache = [];
  }
  return cache;
}

async function save(items: SavedReference[]) {
  cache = items;
  listeners.forEach((fn) => fn(items));
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(items));
  } catch (error) {
    console.warn("Saved references: could not save", error);
  }
}

/** Saves the reference, or removes it if it is already saved. */
export async function toggleSavedReference(
  reference: Record<string, unknown>,
  sect: "shia" | "sunni"
): Promise<boolean> {
  const items = await load();
  const id = referenceId(reference);
  if (items.some((i) => i.id === id)) {
    await save(items.filter((i) => i.id !== id));
    return false;
  }
  await save([{ id, reference, sect, savedAt: Date.now() }, ...items]);
  return true;
}

/** Live list of saved references, newest first. */
export function useSavedReferences(): SavedReference[] {
  const [items, setItems] = useState<SavedReference[]>(cache ?? []);
  useEffect(() => {
    let active = true;
    load().then((loaded) => active && setItems(loaded));
    listeners.add(setItems);
    return () => {
      active = false;
      listeners.delete(setItems);
    };
  }, []);
  return items;
}
