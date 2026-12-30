/**
 * API utilities for Deen mobile app
 * Handles chat API calls, session management
 * Uses standard fetch API (compatible with Expo Go)
 * Note: Backend streams the response, but we wait for full response on mobile
 */

import AsyncStorage from "@react-native-async-storage/async-storage";
import uuid from "react-native-uuid";
import { getValidAccessToken } from "./auth";
import type { Reference } from "./chatStorage";
import { CONFIG } from "./config";
import { STORAGE_KEYS } from "./constants";

const API_BASE_URL = CONFIG.API_BASE_URL;
const SESSION_KEY = STORAGE_KEYS.SESSION_ID;

// Helpful when debugging real-device networking (phone must be able to reach this host:port)
console.log("🌐 API_BASE_URL =", API_BASE_URL);

// ---- Types ----

export interface HikmahTree {
  id: number;
  title: string;
  subtitle?: string;
  summary?: string;
  tags?: string[];
  skill_level?: string;
  lessons?: { id: string; title: string }[]; // Added for progress computation
}

export interface Lesson {
  id: number;
  hikmah_tree_id: number;
  title: string;
  summary?: string;
  order_position: number;
  estimated_minutes?: number;
  content?: string; // Sometimes used as fallback summary
}

export interface LessonContent {
  id: number;
  lesson_id: number;
  content_body: string;
  order_position: number;
}

export interface UserProgress {
  id: number;
  user_id: string;
  hikmah_tree_id: number;
  lesson_id: number;
  content_id?: number;
  is_completed: boolean;
  last_position: number;
  percent_complete: number;
  updated_at: string;
}

export interface QuizChoiceResponse {
  id: number;
  choice_key: string;
  choice_text: string;
  order_position: number;
}

export interface QuizQuestionResponse {
  id: number;
  prompt: string;
  order_position: number;
  choices: QuizChoiceResponse[];
  correct_choice_id: number;
  explanation: string | null;
}

export interface LessonPageQuizQuestionsResponse {
  lesson_content_id: number;
  questions: QuizQuestionResponse[];
}

export interface SubmitLessonPageQuizAnswerRequest {
  user_id: string;
  question_id: number;
  selected_choice_id: number;
  answered_at?: string;
}

export interface ElaborationPayload {
  selected_text: string;
  context_text: string;
  hikmah_tree_name: string;
  lesson_name: string;
  lesson_summary: string;
  user_id: string;
  /** Answer language (API code, e.g. "arabic"); backend defaults to english. */
  language?: string;
}

export interface BaselinePrimerResponse {
  lesson_id: number;
  baseline_bullets: string[];
  updated_at: string | null;
}

export interface PersonalizedPrimerRequest {
  user_id: string;
  lesson_id: number;
  force_refresh?: boolean;
  filter?: boolean;
  /** Primer language (API code, e.g. "arabic"); backend defaults to english. */
  language?: string;
}

export interface PersonalizedPrimerMetadata {
  from_cache: boolean;
  generated_at: string | null;
  stale: boolean;
  personalized_available: boolean;
}

type PrimerStreamHandlers = {
  onStatus?: (message: string) => void;
  onBullet?: (bullet: { index: number; content: string }) => void;
  onMetadata?: (metadata: PersonalizedPrimerMetadata) => void;
  onError?: (payload: Record<string, unknown>) => void;
  onDone?: (payload: { success?: boolean }) => void;
};

// ---- Session helpers ----

/**
 * Get or create a session ID
 * Stored in AsyncStorage for persistence across app restarts
 */
export async function getOrCreateSessionId(): Promise<string> {
  try {
    let id = await AsyncStorage.getItem(SESSION_KEY);
    if (!id) {
      id = uuid.v4() as string;
      await AsyncStorage.setItem(SESSION_KEY, id);
      console.log("🆕 Created new session:", id.substring(0, 8) + "...");
    } else {
      console.log("📋 Using existing session:", id.substring(0, 8) + "...");
    }
    return id;
  } catch (e) {
    console.error("❌ Error getting session ID:", e);
    // Fallback to memory-only session ID
    const fallbackId = uuid.v4() as string;
    console.warn(
      "⚠️ Using memory-only session (storage failed):",
      fallbackId.substring(0, 8) + "..."
    );
    return fallbackId;
  }
}

/**
 * Start a new conversation by generating a new session ID
 */
export async function startNewConversation(): Promise<string> {
  try {
    const id = uuid.v4() as string;
    await AsyncStorage.setItem(SESSION_KEY, id);
    console.log("🔄 New conversation started:", id.substring(0, 8) + "...");
    return id;
  } catch (e) {
    console.error("❌ Error starting new conversation:", e);
    const fallbackId = uuid.v4() as string;
    console.warn("⚠️ Using memory-only session for new conversation");
    return fallbackId;
  }
}

// ---- API calls ----

async function withAuthHeaders(
  headers: Record<string, string> = {}
): Promise<Record<string, string>> {
  try {
    const token = await getValidAccessToken();
    if (!token) return headers;
    return { ...headers, Authorization: `Bearer ${token}` };
  } catch {
    return headers;
  }
}

/**
 * Send a chat message with TRUE streaming using XMLHttpRequest
 * Works in Expo Go without native modules!
 * @param userQuery - The user's message
 * @param sessionId - Session ID for Redis storage
 * @param targetLanguage - Target language for response
 * @param onChunk - Callback for each chunk as it arrives
 * @returns Promise<string> - Returns the complete response text
 */
export async function sendChatMessageStream(
  userQuery: string,
  sessionId: string,
  targetLanguage: string = "english",
  onChunk: (chunk: string) => void
): Promise<string> {
  console.log(
    `💬 Sending message (${userQuery.length} chars) in ${targetLanguage}`
  );

  const bearer = await getValidAccessToken().catch(() => null);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let accumulatedText = "";
    let lastProcessedIndex = 0;

    const url = `${API_BASE_URL}/chat/stream`;
    console.log("➡️ POST", url);
    xhr.open("POST", url);
    xhr.setRequestHeader("Content-Type", "application/json");
    if (bearer) {
      xhr.setRequestHeader("Authorization", `Bearer ${bearer}`);
    }
    // Ensure we fail fast instead of hanging forever on unreachable hosts
    xhr.timeout = 30000;

    // Handle progress events - this fires as chunks arrive!
    xhr.onprogress = () => {
      const currentText = xhr.responseText;

      // Only process new text since last update
      if (currentText.length > lastProcessedIndex) {
        accumulatedText = currentText;
        lastProcessedIndex = currentText.length;

        // Call onChunk with accumulated text so far
        onChunk(accumulatedText);
      }
    };

    xhr.onload = () => {
      if (xhr.status === 200) {
        const finalText = xhr.responseText;
        console.log(`✅ Chat response received (${finalText.length} chars)`);

        // Make sure we have the final text
        if (finalText.length > accumulatedText.length) {
          accumulatedText = finalText;
          onChunk(accumulatedText);
        }

        resolve(accumulatedText);
      } else {
        const errorText = xhr.responseText || xhr.statusText;
        console.error(`❌ Chat API error - HTTP ${xhr.status}: ${errorText}`);
        reject(new Error(`HTTP ${xhr.status}: ${errorText}`));
      }
    };

    xhr.onerror = () => {
      console.error(
        "❌ Network error - Check your connection and backend availability",
        {
          url,
          status: xhr.status,
          readyState: xhr.readyState,
        }
      );
      reject(new Error("Network error during streaming"));
    };

    xhr.ontimeout = () => {
      console.error("❌ Request timeout - Backend took too long to respond");
      reject(new Error("Request timeout"));
    };

    // Send the request
    const body = JSON.stringify({
      user_query: userQuery,
      session_id: sessionId,
      language: targetLanguage,
    });

    xhr.send(body);
  });
}

/**
 * True when a chat request was rejected by the backend's per-user rate limit.
 * The chat clients reject with `Error("HTTP <status>: <body>")`.
 */
export function isRateLimitError(error: unknown): boolean {
  return error instanceof Error && /^HTTP 429\b/.test(error.message);
}

/**
 * Send a chat message with automatic parsing and TRUE streaming via the
 * agentic SSE endpoint (/chat/stream/agentic).
 * Text appears progressively as response_chunk events arrive.
 * Hadith and Quran references are merged into a single array on completion.
 * @param userQuery - The user's message
 * @param sessionId - Session ID for conversation persistence
 * @param targetLanguage - Target language for response
 * @param onChunk - Callback for each accumulated text chunk as it streams in
 * @param onComplete - Callback when complete with final text and merged references
 * @param onError - Callback for errors
 * @param onStatus - Optional callback for agentic status step updates
 */
export async function sendChatMessage(
  userQuery: string,
  sessionId: string,
  targetLanguage: string,
  onChunk: (fullMessage: string) => void,
  onComplete: (responseText: string, references: any[]) => void,
  onError: (error: Error) => void,
  onStatus?: (status: { step: string; message: string }) => void
): Promise<void> {
  let finalText = "";
  const mergedRefs: Reference[] = [];

  try {
    await sendAgenticChatStream(userQuery, sessionId, targetLanguage, {
      onStatus: (status) => {
        onStatus?.(status);
      },
      onChunk: (accumulatedText) => {
        finalText = accumulatedText;
        onChunk(accumulatedText);
      },
      onResponseEnd: () => {
        // Text is complete; references may still follow — do not call onComplete yet
      },
      onHadithReferences: (refs) => {
        mergedRefs.push(...refs);
        if (refs.length > 0) {
          console.log(`📚 Received ${refs.length} hadith reference(s)`);
        }
      },
      onQuranReferences: (refs) => {
        mergedRefs.push(...refs);
        if (refs.length > 0) {
          console.log(`📖 Received ${refs.length} Quran reference(s)`);
        }
      },
      onError: (message) => {
        // Surface error but wait for done before rejecting so the stream
        // lifecycle stays clean (backend sends done after error)
        onError(new Error(message));
      },
      onDone: () => {
        if (mergedRefs.length > 0) {
          console.log(`📚 Total references: ${mergedRefs.length}`);
        }
        onComplete(finalText, mergedRefs);
      },
    });
  } catch (error) {
    console.error("❌ Chat message error:", error);
    onError(error as Error);
  }
}

/**
 * Parse stream response to separate text from references
 * @param fullMessage - The complete streamed message
 * @returns Object with responseText and references
 */
export function parseStreamResponse(fullMessage: string): {
  responseText: string;
  references: any[];
} {
  // Be lenient about whitespace/newlines around the marker
  const marker = "[REFERENCES]";
  const markerIndex = fullMessage.indexOf(marker);

  if (markerIndex === -1) {
    // No references found
    return { responseText: fullMessage.trim(), references: [] };
  }

  // Everything before marker is the assistant text
  const responseText = fullMessage.slice(0, markerIndex).trim();

  // Everything after marker may include extra newlines — trim it
  const afterMarker = fullMessage.slice(markerIndex + marker.length).trim();

  // Try to parse JSON
  try {
    const parsed = JSON.parse(afterMarker);

    // Support both array and { references: [...] }
    const references = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.references)
      ? parsed.references
      : [];

    return { responseText, references };
  } catch (err) {
    console.error("Error parsing references JSON:", err);
    return { responseText, references: [] };
  }
}

type AgenticChatHandlers = {
  onStatus?: (status: { step: string; message: string }) => void;
  onChunk?: (accumulatedText: string) => void;
  onResponseEnd?: () => void;
  onHadithReferences?: (refs: Reference[]) => void;
  onQuranReferences?: (refs: Reference[]) => void;
  onError?: (message: string) => void;
  onDone?: () => void;
};

/**
 * Stream the agentic chat endpoint using proper SSE frame parsing.
 * Uses XMLHttpRequest + onprogress for Expo Go compatibility (same pattern
 * as streamPersonalizedPrimer).
 */
export async function sendAgenticChatStream(
  userQuery: string,
  sessionId: string,
  targetLanguage: string = "english",
  handlers: AgenticChatHandlers = {},
  options?: { signal?: AbortSignal }
): Promise<void> {
  const bearer = await getValidAccessToken().catch(() => null);
  const { signal } = options || {};

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let lastProcessedIndex = 0;
    let buffer = "";
    let accumulatedText = "";
    let settled = false;

    const clearAbortListener = () => {
      if (signal) signal.removeEventListener("abort", handleAbort);
    };

    const settleResolve = () => {
      if (settled) return;
      settled = true;
      clearAbortListener();
      resolve();
    };

    const settleReject = (error: Error) => {
      if (settled) return;
      settled = true;
      clearAbortListener();
      reject(error);
    };

    const handleAbort = () => {
      xhr.abort();
      settleReject(new Error("aborted"));
    };

    if (signal) {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener("abort", handleAbort, { once: true });
    }

    const parseData = (rawData: string): Record<string, unknown> => {
      const trimmed = rawData.trim();
      if (!trimmed) return {};
      try {
        return JSON.parse(trimmed) as Record<string, unknown>;
      } catch {
        return { raw: trimmed };
      }
    };

    const dispatchFrame = (frame: string) => {
      const trimmedFrame = frame.trim();
      if (!trimmedFrame) return;

      const lines = trimmedFrame.split(/\r?\n/);
      let eventName = "message";
      const dataLines: string[] = [];

      for (const line of lines) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trimStart());
        }
      }

      const payload = parseData(dataLines.join("\n"));

      switch (eventName) {
        case "status": {
          handlers.onStatus?.({
            step: String(payload.step ?? ""),
            message: String(payload.message ?? ""),
          });
          break;
        }

        case "response_chunk": {
          const token = typeof payload.token === "string" ? payload.token : "";
          accumulatedText += token;
          handlers.onChunk?.(accumulatedText);
          break;
        }

        case "response_end": {
          handlers.onResponseEnd?.();
          break;
        }

        case "hadith_references": {
          const refs = Array.isArray(payload.references)
            ? (payload.references as Reference[]).map((r) => ({
                ...r,
                type: "hadith" as const,
              }))
            : [];
          handlers.onHadithReferences?.(refs);
          break;
        }

        case "quran_references": {
          const refs = Array.isArray(payload.references)
            ? (payload.references as Reference[]).map((r) => ({
                ...r,
                type: "quran" as const,
              }))
            : [];
          handlers.onQuranReferences?.(refs);
          break;
        }

        case "error": {
          const msg = String(payload.message ?? "Streaming failed");
          console.error("❌ Agentic chat error event:", msg);
          handlers.onError?.(msg);
          break;
        }

        case "done": {
          handlers.onDone?.();
          settleResolve();
          break;
        }

        default:
          break;
      }
    };

    const processChunk = (chunk: string) => {
      if (!chunk) return;
      buffer += chunk;

      while (true) {
        const match = buffer.match(/\r?\n\r?\n/);
        if (!match || typeof match.index !== "number") break;
        const frame = buffer.slice(0, match.index);
        buffer = buffer.slice(match.index + match[0].length);
        dispatchFrame(frame);
      }
    };

    const url = `${API_BASE_URL}/chat/stream/agentic`;
    console.log("➡️ POST (agentic)", url);
    xhr.open("POST", url);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.setRequestHeader("Accept", "text/event-stream");
    if (bearer) {
      xhr.setRequestHeader("Authorization", `Bearer ${bearer}`);
    }
    xhr.timeout = 120000;

    xhr.onprogress = () => {
      const currentText = xhr.responseText;
      if (currentText.length <= lastProcessedIndex) return;
      const nextChunk = currentText.slice(lastProcessedIndex);
      lastProcessedIndex = currentText.length;
      processChunk(nextChunk);
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        // Flush any remaining buffered frames
        if (buffer.trim()) {
          dispatchFrame(buffer);
          buffer = "";
        }
        settleResolve();
      } else {
        const errorText = xhr.responseText || xhr.statusText;
        console.error(`❌ Agentic chat API error - HTTP ${xhr.status}: ${errorText}`);
        settleReject(new Error(`HTTP ${xhr.status}: ${errorText}`));
      }
    };

    xhr.onerror = (event) => {
      console.error(
        `❌ Network error during agentic chat streaming (status=${xhr.status}, readyState=${xhr.readyState}, bytesReceived=${lastProcessedIndex})`,
        event
      );
      settleReject(new Error("Network error during agentic streaming"));
    };

    xhr.ontimeout = () => {
      console.error("❌ Agentic chat request timeout");
      settleReject(new Error("Agentic chat request timeout"));
    };

    xhr.send(
      JSON.stringify({
        user_query: userQuery,
        session_id: sessionId,
        language: targetLanguage,
      })
    );
  });
}

/**
 * Search for references based on user query
 * @param userQuery - The search query
 * @returns Promise with search results containing shia and sunni references
 */
export async function searchReferences(userQuery: string): Promise<{
  response?: {
    shia?: any[];
    sunni?: any[];
  };
  error?: string;
}> {
  console.log(`🔍 Searching references: "${userQuery.substring(0, 50)}..."`);

  try {
    const response = await fetch(`${API_BASE_URL}/references/`, {
      method: "POST",
      headers: await withAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ user_query: userQuery }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error(
        `❌ Reference search failed - HTTP ${response.status}: ${errorText}`
      );
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const shiaCount = data.response?.shia?.length || 0;
    const sunniCount = data.response?.sunni?.length || 0;
    console.log(
      `✅ Found ${shiaCount} Shia and ${sunniCount} Sunni reference(s)`
    );

    return data;
  } catch (error) {
    console.error("❌ Reference search error:", error);
    throw error;
  }
}

// ---------------------------
// Primers API helpers
// ---------------------------

/** GET /primers/{lesson_id}/baseline */
export async function getBaselinePrimer(
  lessonId: number,
  params: { language?: string } = {}
): Promise<BaselinePrimerResponse | null> {
  const response = await fetch(`${API_BASE_URL}/primers/${lessonId}/baseline${buildQuery(params)}`, {
    method: "GET",
    headers: await withAuthHeaders({ "Content-Type": "application/json" }),
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }

  const data = await response.json();
  return {
    lesson_id: Number(data?.lesson_id ?? lessonId),
    baseline_bullets: Array.isArray(data?.baseline_bullets)
      ? data.baseline_bullets.filter(
          (item: unknown): item is string => typeof item === "string"
        )
      : [],
    updated_at: data?.updated_at ?? null,
  };
}

/**
 * POST /primers/personalized/stream
 * Streams SSE primer events via XMLHttpRequest for Expo compatibility.
 */
export async function streamPersonalizedPrimer(
  request: PersonalizedPrimerRequest,
  handlers: PrimerStreamHandlers = {},
  options?: { signal?: AbortSignal }
): Promise<void> {
  const bearer = await getValidAccessToken().catch(() => null);
  const { signal } = options || {};

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let lastProcessedIndex = 0;
    let buffer = "";
    let settled = false;
    const clearAbortListener = () => {
      if (signal) {
        signal.removeEventListener("abort", handleAbort);
      }
    };

    const settleResolve = () => {
      if (settled) return;
      settled = true;
      clearAbortListener();
      resolve();
    };

    const settleReject = (error: Error) => {
      if (settled) return;
      settled = true;
      clearAbortListener();
      reject(error);
    };

    const handleAbort = () => {
      xhr.abort();
      settleReject(new Error("aborted"));
    };

    if (signal) {
      if (signal.aborted) {
        return handleAbort();
      }
      signal.addEventListener("abort", handleAbort, { once: true });
    }

    const parseData = (rawData: string): Record<string, unknown> => {
      const trimmed = rawData.trim();
      if (!trimmed) return {};
      try {
        return JSON.parse(trimmed) as Record<string, unknown>;
      } catch {
        return { raw: trimmed };
      }
    };

    const dispatchFrame = (frame: string) => {
      const trimmedFrame = frame.trim();
      if (!trimmedFrame) return;

      const lines = trimmedFrame.split(/\r?\n/);
      let eventName = "message";
      const dataLines: string[] = [];

      for (const line of lines) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
          continue;
        }
        if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trimStart());
        }
      }

      const payload = parseData(dataLines.join("\n"));

      if (eventName === "status") {
        handlers.onStatus?.(String(payload.message ?? ""));
        return;
      }

      if (eventName === "bullet") {
        const content = payload.content;
        if (typeof content === "string") {
          const index =
            typeof payload.index === "number" ? payload.index : -1;
          handlers.onBullet?.({ index, content });
        }
        return;
      }

      if (eventName === "metadata") {
        handlers.onMetadata?.({
          from_cache: Boolean(payload.from_cache),
          generated_at:
            typeof payload.generated_at === "string" ? payload.generated_at : null,
          stale: Boolean(payload.stale),
          personalized_available: Boolean(payload.personalized_available),
        });
        return;
      }

      if (eventName === "error") {
        handlers.onError?.(payload);
        return;
      }

      if (eventName === "done") {
        handlers.onDone?.(payload as { success?: boolean });
        settleResolve();
      }
    };

    const processChunk = (chunk: string) => {
      if (!chunk) return;
      buffer += chunk;

      while (true) {
        const match = buffer.match(/\r?\n\r?\n/);
        if (!match || typeof match.index !== "number") break;

        const frame = buffer.slice(0, match.index);
        buffer = buffer.slice(match.index + match[0].length);
        dispatchFrame(frame);
      }
    };

    xhr.open("POST", `${API_BASE_URL}/primers/personalized/stream`);
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.setRequestHeader("Accept", "text/event-stream");
    if (bearer) {
      xhr.setRequestHeader("Authorization", `Bearer ${bearer}`);
    }
    xhr.timeout = 30000;

    xhr.onprogress = () => {
      const currentText = xhr.responseText;
      if (currentText.length <= lastProcessedIndex) return;
      const nextChunk = currentText.slice(lastProcessedIndex);
      lastProcessedIndex = currentText.length;
      processChunk(nextChunk);
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        if (buffer.trim()) {
          dispatchFrame(buffer);
        }
        settleResolve();
      } else {
        const errorText = xhr.responseText || xhr.statusText;
        settleReject(new Error(`HTTP ${xhr.status}: ${errorText}`));
      }
    };

    xhr.onerror = () => {
      settleReject(new Error("Network error during primer streaming"));
    };

    xhr.ontimeout = () => {
      settleReject(new Error("Primer streaming timeout"));
    };

    xhr.send(JSON.stringify(request));
  });
}

// ---------------------------
// Saved Chat API helpers
// ---------------------------

export interface SavedChatListItem {
  session_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  message_count: number;
}

export interface SavedChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface SavedChatListResponse {
  items: SavedChatListItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface SavedChatDetailResponse {
  session_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  messages: SavedChatMessage[];
  total_messages: number;
  limit: number;
  offset: number;
}

/**
 * Fetch the current user's saved chat sessions, sorted by most recently active.
 * Requires authentication. Returns null if no token is available.
 */
export async function fetchSavedChats(
  limit = 20,
  offset = 0
): Promise<SavedChatListResponse | null> {
  try {
    const token = await getValidAccessToken().catch(() => null);
    if (!token) return null;

    const url = `${API_BASE_URL}/chat/saved?limit=${limit}&offset=${offset}`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      console.error(`❌ fetchSavedChats failed - HTTP ${response.status}: ${text}`);
      throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
    }

    return response.json();
  } catch (e) {
    console.error("❌ fetchSavedChats error:", e);
    throw e;
  }
}

/**
 * Fetch a single saved chat with its full message history.
 * Requires authentication. Returns null if no token is available.
 */
export async function fetchSavedChatDetail(
  sessionId: string,
  limit = 200,
  offset = 0
): Promise<SavedChatDetailResponse | null> {
  try {
    const token = await getValidAccessToken().catch(() => null);
    if (!token) return null;

    const url = `${API_BASE_URL}/chat/saved/${encodeURIComponent(sessionId)}?limit=${limit}&offset=${offset}`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status === 404) {
      console.warn(`⚠️ Saved chat not found: ${sessionId.substring(0, 8)}...`);
      return null;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      console.error(`❌ fetchSavedChatDetail failed - HTTP ${response.status}: ${text}`);
      throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
    }

    return response.json();
  } catch (e) {
    console.error("❌ fetchSavedChatDetail error:", e);
    throw e;
  }
}

// ---------------------------
// Hikmah CRUD API helpers
// ---------------------------

function buildQuery(params: Record<string, any> = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

/**
 * GET /hikmah-trees
 */
export async function getHikmahTrees(params = {}): Promise<HikmahTree[]> {
  const url = `${API_BASE_URL}/hikmah-trees${buildQuery(params)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: await withAuthHeaders({ "Content-Type": "application/json" }),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  return response.json();
}

/** GET /hikmah-trees/{tree_id} */
export async function getHikmahTree(
  treeId: string | number,
  params: Record<string, any> = {}
): Promise<HikmahTree> {
  const response = await fetch(`${API_BASE_URL}/hikmah-trees/${treeId}${buildQuery(params)}`, {
    method: "GET",
    headers: await withAuthHeaders({ "Content-Type": "application/json" }),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  return response.json();
}

/**
 * GET /lessons filtered by tree
 */
export async function getLessonsByTreeId(
  treeId: number,
  params: Record<string, any> = { order_by: "order_position" }
): Promise<Lesson[]> {
  const query = { ...params, hikmah_tree_id: treeId };
  const url = `${API_BASE_URL}/lessons${buildQuery(query)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: await withAuthHeaders({ "Content-Type": "application/json" }),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  const data = await response.json();
  // Defensive: sort by order_position if present
  return Array.isArray(data)
    ? data.slice().sort((a, b) => {
        const ao = a?.order_position ?? Number.MAX_SAFE_INTEGER;
        const bo = b?.order_position ?? Number.MAX_SAFE_INTEGER;
        return ao - bo;
      })
    : data;
}

/** GET /lessons/{lesson_id} */
export async function getLessonById(
  lessonId: string | number,
  params: Record<string, any> = {}
): Promise<Lesson> {
  const response = await fetch(`${API_BASE_URL}/lessons/${lessonId}${buildQuery(params)}`, {
    method: "GET",
    headers: await withAuthHeaders({ "Content-Type": "application/json" }),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  return response.json();
}

/**
 * GET /lesson-content by lessonId
 */
export async function getLessonContent(
  lessonId: number,
  params: Record<string, any> = {}
): Promise<LessonContent[]> {
  const query = { ...params, lesson_id: lessonId };
  const url = `${API_BASE_URL}/lesson-content${buildQuery(query)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: await withAuthHeaders({ "Content-Type": "application/json" }),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  const data = await response.json();
  return Array.isArray(data)
    ? data.slice().sort((a, b) => {
        const ao = a?.order_position ?? Number.MAX_SAFE_INTEGER;
        const bo = b?.order_position ?? Number.MAX_SAFE_INTEGER;
        return ao - bo;
      })
    : data;
}

// ---------------------------
// Lesson Page Quiz API helpers
// ---------------------------

/** GET /hikmah/pages/{lessonContentId}/quiz-questions */
export async function getLessonPageQuizQuestions(
  lessonContentId: number,
  params: Record<string, any> = {}
): Promise<LessonPageQuizQuestionsResponse> {
  const url = `${API_BASE_URL}/hikmah/pages/${lessonContentId}/quiz-questions${buildQuery(params)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: await withAuthHeaders({ "Content-Type": "application/json" }),
  });
  if (response.status === 404) {
    return { lesson_content_id: lessonContentId, questions: [] };
  }
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  return response.json();
}

/** POST /hikmah/pages/{lessonContentId}/quiz-submit (fire-and-forget) */
export async function submitLessonPageQuizAnswer(
  lessonContentId: number,
  payload: SubmitLessonPageQuizAnswerRequest
): Promise<void> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/hikmah/pages/${lessonContentId}/quiz-submit`,
      {
        method: "POST",
        headers: await withAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      }
    );
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      console.warn(`Quiz submit non-2xx ${response.status}: ${text}`);
    }
  } catch (err) {
    console.warn("Quiz submit failed:", err);
  }
}

// ---------------------------
// Daily quiz API helpers
// ---------------------------

export type DailyQuizLetter = "A" | "B" | "C" | "D";

export interface DailyQuizAnswer {
  selected: DailyQuizLetter;
  correct: DailyQuizLetter;
  is_correct: boolean;
  explanation: string;
}

export interface DailyQuiz {
  /** YYYY-MM-DD, the date this question is scheduled for. */
  quiz_date: string;
  question_id: number;
  question: string;
  options: { letter: DailyQuizLetter; text: string }[];
  source: string;
  /** Null until the user answers; the correct letter is not sent before then. */
  answer: DailyQuizAnswer | null;
  streak: { count: number; answered_today: boolean };
}

export interface SubmitDailyQuizAnswerRequest {
  local_date: string;
  question_id: number;
  selected: DailyQuizLetter;
  language: string;
}

/** The server answered, but not with a 2xx. */
export class ApiStatusError extends Error {
  status: number;
  constructor(status: number, detail: string) {
    super(`HTTP ${status}: ${detail}`);
    this.name = "ApiStatusError";
    this.status = status;
  }
}

const DAILY_QUIZ_TIMEOUT_MS = 15000;

async function dailyQuizRequest(path: string, init: RequestInit): Promise<DailyQuiz> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DAILY_QUIZ_TIMEOUT_MS);
  try {
    const response = await fetch(`${API_BASE_URL}/daily-quiz/${path}`, {
      ...init,
      headers: await withAuthHeaders({ "Content-Type": "application/json" }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new ApiStatusError(response.status, text || response.statusText);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** GET /daily-quiz/today */
export async function getDailyQuiz(params: {
  local_date: string;
  language: string;
}): Promise<DailyQuiz> {
  return dailyQuizRequest(`today${buildQuery(params)}`, { method: "GET" });
}

/** POST /daily-quiz/answer. The first answer for a date is final. */
export async function submitDailyQuizAnswer(
  payload: SubmitDailyQuizAnswerRequest
): Promise<DailyQuiz> {
  return dailyQuizRequest("answer", { method: "POST", body: JSON.stringify(payload) });
}

// ---------------------------
// User Progress API helpers
// ---------------------------

/** GET /user-progress */
export async function listUserProgress(params = {}): Promise<UserProgress[]> {
  const url = `${API_BASE_URL}/user-progress${buildQuery(params)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: await withAuthHeaders({ "Content-Type": "application/json" }),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  return response.json();
}

/** POST /user-progress */
export async function createUserProgress(
  payload: Partial<UserProgress>
): Promise<UserProgress> {
  const response = await fetch(`${API_BASE_URL}/user-progress`, {
    method: "POST",
    headers: await withAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  return response.json();
}

/** PATCH /user-progress/{progress_id} */
export async function updateUserProgress(
  progressId: number,
  payload: Partial<UserProgress>
): Promise<UserProgress> {
  const response = await fetch(`${API_BASE_URL}/user-progress/${progressId}`, {
    method: "PATCH",
    headers: await withAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`HTTP ${response.status}: ${text || response.statusText}`);
  }
  return response.json();
}

/**
 * Upsert user progress by (user_id, lesson_id[, content_id])
 * - If a record exists, PATCH it; else, POST a new one.
 */
export async function upsertUserProgress(progress: Partial<UserProgress>) {
  const { user_id, hikmah_tree_id, lesson_id, content_id, ...rest } =
    progress || {};
  if (!user_id || !lesson_id) {
    throw new Error("upsertUserProgress requires user_id and lesson_id");
  }
  const existing = await listUserProgress({
    user_id,
    hikmah_tree_id,
    lesson_id,
    content_id,
  });
  if (Array.isArray(existing) && existing.length > 0) {
    const first = existing[0];
    return updateUserProgress(first.id, rest);
  }
  return createUserProgress({
    user_id,
    hikmah_tree_id,
    lesson_id,
    content_id,
    ...rest,
  });
}

// ---------------------------
// AI Elaboration Helper
// ---------------------------

/**
 * Get streaming elaboration for selected text
 * Reuses the same XMLHttpRequest approach as chat streaming for Expo Go compatibility
 */
export async function elaborateSelectionStream(
  payload: ElaborationPayload,
  onChunk: (text: string) => void,
  options?: { signal?: AbortSignal }
): Promise<string> {
  const bearer = await getValidAccessToken().catch(() => null);
  const { signal } = options || {};
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let accumulatedText = "";
    let lastProcessedIndex = 0;

    const handleAbort = () => {
      xhr.abort();
      reject(new Error("aborted"));
    };

    if (signal) {
      if (signal.aborted) {
        return handleAbort();
      }
      signal.addEventListener("abort", handleAbort, { once: true });
    }

    xhr.open("POST", `${API_BASE_URL}/hikmah/elaborate/stream`);
    xhr.setRequestHeader("Content-Type", "application/json");
    if (bearer) {
      xhr.setRequestHeader("Authorization", `Bearer ${bearer}`);
    }

    xhr.onprogress = () => {
      const currentText = xhr.responseText;
      if (currentText.length > lastProcessedIndex) {
        accumulatedText = currentText;
        lastProcessedIndex = currentText.length;
        onChunk(accumulatedText);
      }
    };

    xhr.onload = () => {
      if (xhr.status === 200) {
        const finalText = xhr.responseText;
        if (finalText.length > accumulatedText.length) {
          accumulatedText = finalText;
          onChunk(accumulatedText);
        }
        resolve(accumulatedText);
      } else {
        const errorText = xhr.responseText || xhr.statusText;
        reject(new Error(`HTTP ${xhr.status}: ${errorText}`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error during streaming"));
    };

    xhr.send(JSON.stringify(payload));
  });
}

// ---- Account ----

/**
 * Delete the authenticated user's account.
 * Calls DELETE /account/me with the Supabase Bearer token.
 * Returns void on 204 success; throws a descriptive Error on failure.
 */
export async function deleteAccount(): Promise<void> {
  const authHeaders = await withAuthHeaders();
  const res = await fetch(`${API_BASE_URL}/account/me`, {
    method: "DELETE",
    headers: authHeaders,
  });
  if (!res.ok) {
    const errorText = await res.text().catch(() => res.statusText);
    throw new Error(`Failed to delete account (HTTP ${res.status}): ${errorText}`);
  }
}
