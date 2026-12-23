/**
 * useLearningProgress — the single source of "where am I in Hikmah?" for the
 * Home screen's Continue Learning card and the Home sidebar's Hikmah Tree card.
 *
 * Picks the tree the user most recently read (local last-read marker), falling
 * back to the most recently updated backend progress row, then to the first
 * available tree. Completion is computed with `useHikmahProgress`, the same
 * hook the Hikmah tab and tree detail screen use, so every surface shows the
 * same percentage.
 */

import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";

import { useAuth } from "@/hooks/useAuth";
import { useHikmahProgress } from "@/hooks/useHikmahProgress";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import {
  getHikmahTree,
  getHikmahTrees,
  getLessonsByTreeId,
  listUserProgress,
  type HikmahTree,
  type UserProgress,
} from "@/utils/api";
import { getLastRead, getProgress, setProgress } from "@/utils/hikmahStorage";

export type LearningProgressStatus = "loading" | "ready" | "empty" | "error";

export interface LearningProgress {
  status: LearningProgressStatus;
  tree: HikmahTree | null;
  percent: number;
  completedCount: number;
  total: number;
  lessonsLeft: number;
  /** Numeric skill level from the tree, when the API provides one. */
  level: string | null;
  /** Route to resume: next incomplete lesson, or the tree overview. */
  resumeHref: string;
  reload: () => void;
}

async function resolveTreeId(
  userId: string | undefined,
  backendProgress: UserProgress[],
  language: string
): Promise<number | null> {
  const lastRead = await getLastRead();
  if (lastRead?.treeId != null && lastRead.treeId !== "") {
    return Number(lastRead.treeId);
  }

  if (userId && backendProgress.length > 0) {
    const latest = [...backendProgress].sort(
      (a, b) =>
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    )[0];
    if (latest?.hikmah_tree_id != null) return Number(latest.hikmah_tree_id);
  }

  const trees = await getHikmahTrees({ limit: 1, language });
  return Array.isArray(trees) && trees[0]?.id != null ? trees[0].id : null;
}

export function useLearningProgress(): LearningProgress {
  const { user } = useAuth();
  const userId = user?.id;
  // Same language the Hikmah tab and tree page ask for, so the card's titles
  // match them and reload when the language changes.
  const { apiCode } = useLanguagePreference();
  const [status, setStatus] = useState<LearningProgressStatus>("loading");
  const [tree, setTree] = useState<HikmahTree | null>(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    try {
      const backendProgress = userId
        ? await listUserProgress({ user_id: userId }).catch(() => [])
        : [];
      const treeId = await resolveTreeId(
        userId,
        Array.isArray(backendProgress) ? backendProgress : [],
        apiCode
      );
      if (treeId == null || Number.isNaN(treeId)) {
        if (requestId === requestRef.current) setStatus("empty");
        return;
      }

      const [treeData, lessons] = await Promise.all([
        getHikmahTree(treeId, { language: apiCode }),
        getLessonsByTreeId(treeId, {
          order_by: "order_position",
          limit: 200,
          language: apiCode,
        }),
      ]);
      const lessonList = Array.isArray(lessons) ? lessons : [];
      const validIds = new Set(lessonList.map((lesson) => String(lesson.id)));

      // Merge backend completions into local storage (the store every
      // Hikmah surface reads) so a fresh install still shows real progress.
      const backendCompleted = (Array.isArray(backendProgress) ? backendProgress : [])
        .filter(
          (row) =>
            row?.is_completed &&
            Number(row.hikmah_tree_id) === treeId &&
            validIds.has(String(row.lesson_id))
        )
        .map((row) => String(row.lesson_id));
      if (backendCompleted.length > 0) {
        const local = await getProgress(treeId);
        const merged = new Set([...local.completedLessonIds, ...backendCompleted]);
        if (merged.size !== local.completedLessonIds.length) {
          await setProgress(treeId, Array.from(merged));
        }
      }

      if (requestId !== requestRef.current) return;
      setTree({
        ...treeData,
        lessons: lessonList.map((lesson) => ({
          id: String(lesson.id),
          title: lesson.title,
        })),
      });
      setStatus("ready");
    } catch (error) {
      console.warn("⚠️ Failed to load learning progress:", error);
      if (requestId === requestRef.current) setStatus("error");
    }
  }, [userId, apiCode]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const { percent, completedCount, total, nextLesson } = useHikmahProgress(tree);

  return useMemo(() => {
    const next = tree ? nextLesson() : null;
    const resumeHref = tree
      ? next && completedCount < total
        ? `/hikmah/lesson/${next.id}?treeId=${tree.id}`
        : `/hikmah/${tree.id}`
      : "/hikmah";
    const rawLevel = tree?.skill_level;
    return {
      status,
      tree,
      percent,
      completedCount,
      total,
      lessonsLeft: Math.max(total - completedCount, 0),
      level: rawLevel != null && String(rawLevel).trim() !== "" ? String(rawLevel) : null,
      resumeHref,
      reload: load,
    };
  }, [status, tree, percent, completedCount, total, nextLesson, load]);
}
