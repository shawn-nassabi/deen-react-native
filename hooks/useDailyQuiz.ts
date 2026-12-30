/**
 * useDailyQuiz — today's question, the user's answer and their streak.
 *
 * The backend owns all three. It picks the question from the date on this
 * device, and it only sends the correct answer once the user has answered, so
 * an answer always needs a connection.
 */

import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import { useLanguagePreference } from "@/hooks/use-language-preference";
import { useAuth } from "@/hooks/useAuth";
import {
  ApiStatusError,
  getDailyQuiz,
  submitDailyQuizAnswer,
  type DailyQuiz,
  type DailyQuizLetter,
} from "@/utils/api";
import { localDateString } from "@/utils/localDate";
import { setQuizAnsweredDate } from "@/utils/quizReminder";

export type DailyQuizError = "offline" | "failed";

/** A response with a status reached the server; anything else did not. */
const errorKind = (error: unknown): DailyQuizError =>
  error instanceof ApiStatusError ? "failed" : "offline";

export function useDailyQuiz() {
  const { user } = useAuth();
  const userId = user?.id;
  const { apiCode } = useLanguagePreference();
  const [quiz, setQuiz] = useState<DailyQuiz | null>(null);
  const [loadError, setLoadError] = useState<DailyQuizError | null>(null);
  const [submitError, setSubmitError] = useState<DailyQuizError | null>(null);
  const [submitting, setSubmitting] = useState<DailyQuizLetter | null>(null);
  // Bumped by every load and submit, so a slow older response is ignored.
  const requestRef = useRef(0);
  const submittingRef = useRef(false);
  // Which user, date and language the question on screen belongs to.
  const shownKeyRef = useRef<string | null>(null);

  const show = useCallback((next: DailyQuiz, key: string) => {
    shownKeyRef.current = key;
    setQuiz(next);
    setLoadError(null);
    void setQuizAnsweredDate(next.answer ? next.quiz_date : null);
  }, []);

  const load = useCallback(async () => {
    if (!userId || submittingRef.current) return;
    const requestId = ++requestRef.current;
    const date = localDateString();
    const key = `${userId}|${date}|${apiCode}`;
    setSubmitError(null);
    if (shownKeyRef.current !== key) {
      // Never leave yesterday's question up while today's loads.
      shownKeyRef.current = null;
      setQuiz(null);
      setLoadError(null);
    }
    try {
      const next = await getDailyQuiz({ local_date: date, language: apiCode });
      if (requestId === requestRef.current) show(next, key);
    } catch (error) {
      if (requestId !== requestRef.current) return;
      console.warn("Daily quiz: could not load", error);
      // A question already on screen for today stays readable.
      if (shownKeyRef.current !== key) setLoadError(errorKind(error));
    }
  }, [apiCode, show, userId]);

  const submit = useCallback(
    async (letter: DailyQuizLetter) => {
      if (!userId || !quiz || quiz.answer || submittingRef.current) return;
      submittingRef.current = true;
      const requestId = ++requestRef.current;
      const date = localDateString();
      let stale = false;
      setSubmitting(letter);
      setSubmitError(null);
      try {
        const next = await submitDailyQuizAnswer({
          local_date: date,
          question_id: quiz.question_id,
          selected: letter,
          language: apiCode,
        });
        if (requestId === requestRef.current) show(next, `${userId}|${date}|${apiCode}`);
      } catch (error) {
        console.warn("Daily quiz: could not submit", error);
        // The day changed while this question was on screen: 409 if another
        // question is due now, 422 if the date sent is already over everywhere.
        stale = error instanceof ApiStatusError && [409, 422].includes(error.status);
        if (!stale) setSubmitError(errorKind(error));
      } finally {
        submittingRef.current = false;
        setSubmitting(null);
      }
      if (stale) {
        shownKeyRef.current = null;
        await load();
      }
    },
    [apiCode, load, quiz, show, userId]
  );

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  // Coming back to the app does not refocus Home, so check for a new day here.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void load();
    });
    return () => sub.remove();
  }, [load]);

  return { quiz, loadError, submitError, submitting, submit, reload: load };
}
