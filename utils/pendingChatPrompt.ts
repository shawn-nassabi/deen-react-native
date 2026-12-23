/**
 * Pending chat prompt — in-memory handoff between the References tab and the Chat tab.
 *
 * When the user taps "Ask about this" on a retrieved reference, we stash the
 * fully-templated elaboration prompt here and navigate to /(tabs)/chat. The
 * chat screen's initialize effect consumes (reads + clears) the value on mount,
 * starts a fresh session, and seeds the input WITHOUT auto-sending.
 *
 * Module scope (not AsyncStorage) is intentional: both tabs live in the same
 * JS runtime, so a synchronous handoff is sufficient and avoids any async-read
 * race with the chat screen's session-init effect. The value also auto-clears
 * on cold start (new JS runtime), which is the desired behavior.
 */

let pendingPrompt: string | null = null;
let pendingAutoSend = false;

/**
 * `autoSend: true` sends the prompt as soon as Chat opens (Home questions);
 * otherwise it is only placed in the input (References "Ask about this").
 */
const promptListeners = new Set<() => void>();

export function setPendingChatPrompt(prompt: string, opts?: { autoSend?: boolean }): void {
  pendingPrompt = prompt;
  pendingAutoSend = !!opts?.autoSend;
  // Lets an already-focused Chat screen pick the prompt up (e.g. "Ask about
  // this" in the Saved sheet opened from Chat's own drawer), since its focus
  // effect won't run again.
  promptListeners.forEach((listener) => listener());
}

/** Subscribe while Chat is focused. Returns an unsubscribe function. */
export function subscribePendingChatPrompt(listener: () => void): () => void {
  promptListeners.add(listener);
  return () => {
    promptListeners.delete(listener);
  };
}

/** Whether the prompt last consumed should be sent immediately. */
export function consumePendingAutoSend(): boolean {
  const value = pendingAutoSend;
  pendingAutoSend = false;
  return value;
}

/**
 * Read-and-clear. Returns the pending prompt and resets the slot to null in
 * the same synchronous call. Safe to call multiple times — subsequent calls
 * return null.
 */
export function consumePendingChatPrompt(): string | null {
  const value = pendingPrompt;
  pendingPrompt = null;
  return value;
}

// ---- Pending saved-chat session ----
// Same handoff pattern, used when a past chat is picked outside the Chat tab
// (e.g. the Home sidebar). The Chat screen consumes it on focus and loads
// that saved conversation.

let pendingSessionId: string | null = null;

export function setPendingChatSession(sessionId: string): void {
  pendingSessionId = sessionId;
}

/** Read-and-clear, like consumePendingChatPrompt. */
export function consumePendingChatSession(): string | null {
  const value = pendingSessionId;
  pendingSessionId = null;
  return value;
}

// ---- Pending new chat ----
// Set by "New chat" outside the Chat tab (Home sidebar); the Chat screen
// consumes it on focus and starts a fresh conversation.

let pendingNewChat = false;

export function requestNewChat(): void {
  pendingNewChat = true;
}

/** Read-and-clear, like consumePendingChatPrompt. */
export function consumeNewChatRequest(): boolean {
  const value = pendingNewChat;
  pendingNewChat = false;
  return value;
}
