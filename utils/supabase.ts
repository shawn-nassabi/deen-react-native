/**
 * Supabase client singleton for React Native / Expo.
 *
 * LargeSecureStore: splits values exceeding expo-secure-store's 2048-byte limit
 * into 2048-byte chunks stored under numeric-suffix keys (<key>.0, <key>.1, ..., <key>.count).
 * Uses only expo-secure-store (already installed) — no additional crypto dependencies.
 *
 * AppState wiring: starts/stops token auto-refresh when the app moves between foreground
 * and background to avoid unnecessary network activity.
 */

import { CONFIG } from "@/utils/config";
import { supabaseAuthStorage } from "@/utils/supabaseStorage";
import { createClient, type SupportedStorage } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

// ---- Retry-enabled fetch ----
// React Native's fetch (whatwg-fetch over native XHR) intermittently drops
// requests with "Network request failed". Safe to retry because xhr.onerror
// means the request never reached the server.

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 500;

async function fetchWithRetry(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fetch(input, init);
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      }
    }
  }
  throw lastError;
}

// ---- Supabase singleton ----

// Expo Router also renders web routes in Node (no `window`), where
// AsyncStorage throws on localStorage access and takes the dev server down:
// there, use throwaway in-memory storage and don't persist or refresh.
const isServerRender = Platform.OS === "web" && typeof window === "undefined";

function createMemoryStorage(): SupportedStorage {
  const store = new Map<string, string>();
  return {
    getItem: async (key) => store.get(key) ?? null,
    setItem: async (key, value) => {
      store.set(key, value);
    },
    removeItem: async (key) => {
      store.delete(key);
    },
  };
}

// Native: chunked SecureStore; web: localStorage (see utils/supabaseStorage*.ts).
const authStorage: SupportedStorage = isServerRender
  ? createMemoryStorage()
  : supabaseAuthStorage;

export const supabase = createClient(
  CONFIG.SUPABASE_URL,
  CONFIG.SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      storage: authStorage,
      autoRefreshToken: !isServerRender,
      persistSession: !isServerRender,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
    global: {
      fetch: fetchWithRetry,
    },
  },
);

// ---- AppState lifecycle wiring ----
// Starts/stops token auto-refresh based on app foreground/background state.
// Co-located here (D-05) to avoid multiple registrations from hooks/screens.
// startAutoRefresh / stopAutoRefresh available since @supabase/supabase-js v2.50+;
// confirmed present in installed version 2.103.0.
AppState.addEventListener("change", (state) => {
  if (state === "active") {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
