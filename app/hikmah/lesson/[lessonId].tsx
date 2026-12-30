import React, { useEffect, useRef, useState, useMemo } from "react";
import {
  StyleSheet,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Platform,
} from "react-native";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import DirectionalIcon from "@/components/ui/DirectionalIcon";
import { ThemedView } from "@/components/themed-view";
import { ThemedText } from "@/components/themed-text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";
import {
  getLessonById,
  getHikmahTree,
  getLessonContent,
  getLessonsByTreeId,
  getBaselinePrimer,
  getLessonPageQuizQuestions,
  upsertUserProgress,
  listUserProgress,
  streamPersonalizedPrimer,
  HikmahTree,
  Lesson,
  LessonContent,
  QuizQuestionResponse,
} from "@/utils/api";
import { setLastRead } from "@/utils/hikmahStorage";
import ElaborationModal from "@/components/hikmah/ElaborationModal";
import { useHikmahProgress } from "@/hooks/useHikmahProgress";
import LessonContentWebView from "@/components/hikmah/LessonContentWebView";
import LessonContentMarkdownRenderer from "@/components/hikmah/LessonContentMarkdownRenderer";
import LessonPrimerPage from "@/components/hikmah/LessonPrimerPage";
import LessonQuizPage from "@/components/hikmah/LessonQuizPage";
import ProgressBar from "@/components/ui/ProgressBar";
import { useAuth } from "@/hooks/useAuth";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import LoadErrorState from "@/components/ui/LoadErrorState";
import { useTranslation } from "react-i18next";

export default function LessonReaderScreen() {
  const { lessonId, treeId } = useLocalSearchParams<{
    lessonId: string;
    treeId: string;
  }>();
  const router = useRouter();
  const colorScheme = useColorScheme();
  // Deep links can open a lesson with no screen behind it; fall back to the tree.
  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else if (treeId) {
      router.replace({ pathname: "/hikmah/[treeId]", params: { treeId } });
    } else {
      router.replace("/(tabs)/hikmah");
    }
  };
  const colors = Colors[colorScheme];
  const { width, isDesktop, readingMaxWidth } = useResponsiveLayout();
  const { user } = useAuth();
  const userId = user?.id;
  const { apiCode } = useLanguagePreference();
  const { t } = useTranslation();

  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [tree, setTree] = useState<HikmahTree | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]); // Full list for navigation
  const [pages, setPages] = useState<LessonContent[]>([]);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [baselinePrimerBullets, setBaselinePrimerBullets] = useState<string[]>(
    []
  );
  const [baselinePrimerLoading, setBaselinePrimerLoading] = useState(false);
  const [personalizedPrimerBullets, setPersonalizedPrimerBullets] = useState<
    string[]
  >([]);
  const [personalizedPrimerLoading, setPersonalizedPrimerLoading] =
    useState(false);
  const [personalizedPrimerUnavailable, setPersonalizedPrimerUnavailable] =
    useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [modalVisible, setModalVisible] = useState(false);

  const [quizzesByContentId, setQuizzesByContentId] = useState<
    Record<number, QuizQuestionResponse[]>
  >({});

  // Selection State
  const [selection, setSelection] = useState<{ text: string; context: string }>(
    { text: "", context: "" }
  );

  // Prevent hydration from overwriting manual toggles
  const pageUpsertSkipRef = useRef(false);
  const skipCompletionSyncRef = useRef(false);
  const personalizedPrimerAbortRef = useRef<AbortController | null>(null);
  const effectiveTreeId =
    treeId ??
    (tree?.id != null
      ? String(tree.id)
      : lesson?.hikmah_tree_id != null
        ? String(lesson.hikmah_tree_id)
        : undefined);

  // Load Data
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);
    setLesson(null);
    setTree(null);
    setLessons([]);
    setPages([]);
    setQuizzesByContentId({});

    if (!lessonId) {
      setError(new Error("Missing lesson id."));
      setLoading(false);
      return () => {
        mounted = false;
      };
    }

    const loadLesson = async () => {
      try {
        const lsn = await getLessonById(lessonId, { language: apiCode });
        if (!mounted) return;

        const resolvedTreeId =
          treeId ??
          (lsn?.hikmah_tree_id != null ? String(lsn.hikmah_tree_id) : "");

        if (!resolvedTreeId || Number.isNaN(Number(resolvedTreeId))) {
          throw new Error("Missing Hikmah tree for this lesson.");
        }

        const [tr, ls, content] = await Promise.all([
          getHikmahTree(resolvedTreeId, { language: apiCode }),
          getLessonsByTreeId(Number(resolvedTreeId), { limit: 200, language: apiCode }),
          getLessonContent(Number(lessonId), { limit: 500, language: apiCode }),
        ]);

        if (!mounted) return;
        setLesson(lsn);
        setTree(tr);
        setLessons(Array.isArray(ls) ? ls : []);
        const sortedPages = Array.isArray(content)
          ? content.slice().sort((a, b) => a.order_position - b.order_position)
          : [];
        setPages(sortedPages);
        setCurrentPageIndex(0);
        setLastRead(resolvedTreeId, lessonId);
        setLoading(false);

        // Fetch quizzes for all pages in parallel; failures are non-fatal
        const quizResults = await Promise.all(
          sortedPages.map((page) =>
            getLessonPageQuizQuestions(page.id, { language: apiCode }).catch((err) => {
              console.warn(`Quiz fetch failed for page ${page.id}:`, err);
              return { lesson_content_id: page.id, questions: [] as QuizQuestionResponse[] };
            })
          )
        );
        if (!mounted) return;
        const quizMap: Record<number, QuizQuestionResponse[]> = {};
        for (const result of quizResults) {
          if (result.questions.length > 0) {
            quizMap[result.lesson_content_id] = result.questions;
          }
        }
        setQuizzesByContentId(quizMap);
      } catch (err: any) {
        if (!mounted) return;
        console.error("Failed to load lesson content:", err);
        setError(err ?? new Error("Failed to load lesson content."));
        setLoading(false);
      }
    };

    loadLesson();

    return () => {
      mounted = false;
    };
  }, [lessonId, treeId, apiCode, reloadKey]);

  // Load baseline + personalized primers for lesson page 1
  useEffect(() => {
    if (!lessonId) return;

    const parsedLessonId = Number(lessonId);
    if (!Number.isFinite(parsedLessonId)) return;

    let mounted = true;
    personalizedPrimerAbortRef.current?.abort();
    personalizedPrimerAbortRef.current = null;

    setBaselinePrimerBullets([]);
    setBaselinePrimerLoading(true);
    setPersonalizedPrimerBullets([]);
    setPersonalizedPrimerLoading(Boolean(userId));
    setPersonalizedPrimerUnavailable(!userId);

    getBaselinePrimer(parsedLessonId, { language: apiCode })
      .then((data) => {
        if (!mounted) return;
        setBaselinePrimerBullets(data?.baseline_bullets ?? []);
      })
      .catch((err) => {
        if (!mounted) return;
        console.warn("Baseline primer fetch failed:", err);
      })
      .finally(() => {
        if (!mounted) return;
        setBaselinePrimerLoading(false);
      });

    if (!userId) {
      setPersonalizedPrimerLoading(false);
      setPersonalizedPrimerUnavailable(true);
      return () => {
        mounted = false;
      };
    }

    const abortController = new AbortController();
    personalizedPrimerAbortRef.current = abortController;
    let receivedBullet = false;
    let metadataAvailable: boolean | undefined = undefined;
    let hasError = false;

    streamPersonalizedPrimer(
      {
        user_id: userId,
        lesson_id: parsedLessonId,
        filter: true,
        language: apiCode,
      },
      {
        onBullet: ({ content }) => {
          if (!mounted) return;
          const cleaned = content.trim();
          if (!cleaned) return;
          receivedBullet = true;
          setPersonalizedPrimerBullets((prev) =>
            prev.includes(cleaned) ? prev : [...prev, cleaned]
          );
        },
        onMetadata: (metadata) => {
          metadataAvailable = metadata.personalized_available;
        },
        onError: () => {
          hasError = true;
        },
      },
      { signal: abortController.signal }
    )
      .catch((err) => {
        if (!mounted) return;
        if (err?.message === "aborted") return;
        hasError = true;
        console.warn("Personalized primer stream failed:", err);
      })
      .finally(() => {
        if (!mounted) return;
        const unavailable =
          hasError || metadataAvailable === false || !receivedBullet;
        setPersonalizedPrimerUnavailable(unavailable);
        setPersonalizedPrimerLoading(false);
      });

    return () => {
      mounted = false;
      abortController.abort();
    };
  }, [lessonId, userId, apiCode]);

  // Sort lessons for next/prev logic
  const sortedLessons = useMemo(() => {
    return lessons
      .slice()
      .sort((a, b) => a.order_position - b.order_position)
      .map((l) => ({ id: String(l.id), title: l.title }));
  }, [lessons]);

  const currentLessonIndex = useMemo(
    () => sortedLessons.findIndex((l) => l.id === String(lessonId)),
    [sortedLessons, lessonId]
  );

  const nextLesson =
    currentLessonIndex >= 0 && currentLessonIndex < sortedLessons.length - 1
      ? sortedLessons[currentLessonIndex + 1]
      : null;

  // Use progress hook for completion status
  const treeWithLessons = useMemo(() => {
    if (!tree) return null;
    return {
      ...tree,
      lessons: sortedLessons,
    };
  }, [tree, sortedLessons]);

  const {
    isCompleted,
    toggleComplete,
    isLoaded: progressLoaded,
  } = useHikmahProgress(treeWithLessons);
  const done = isCompleted(lessonId!);
  const hasPrimerPage = baselinePrimerLoading || baselinePrimerBullets.length > 0;

  type DisplayPage =
    | { kind: "primer" }
    | { kind: "content"; content: LessonContent }
    | { kind: "quiz"; lessonContentId: number; questions: QuizQuestionResponse[] };

  const displayPages: DisplayPage[] = useMemo(() => {
    const out: DisplayPage[] = [];
    if (hasPrimerPage) out.push({ kind: "primer" });
    for (const page of pages) {
      out.push({ kind: "content", content: page });
      const qs = quizzesByContentId[page.id];
      if (qs && qs.length > 0) {
        out.push({ kind: "quiz", lessonContentId: page.id, questions: qs });
      }
    }
    return out;
  }, [hasPrimerPage, pages, quizzesByContentId]);

  const totalPages = displayPages.length;
  const currentEntry: DisplayPage | undefined = displayPages[currentPageIndex];

  useEffect(() => {
    if (totalPages <= 0) return;
    if (currentPageIndex > totalPages - 1) {
      setCurrentPageIndex(totalPages - 1);
    }
  }, [currentPageIndex, totalPages]);

  // Hydrate Progress (Last Position)
  useEffect(() => {
    if (!pages.length || !effectiveTreeId || !lessonId || !progressLoaded) return;
    if (!userId) return;

    let mounted = true;
    listUserProgress({
      user_id: userId,
      hikmah_tree_id: Number(effectiveTreeId),
      lesson_id: Number(lessonId),
    })
      .then((arr) => {
        if (!mounted) return;
        if (Array.isArray(arr) && arr.length > 0) {
          const p = arr[0];
          const lp = Number(p?.last_position);
          if (
            Number.isInteger(lp) &&
            lp >= 0 &&
            !hasPrimerPage
          ) {
            // Map content-only index (lp) to the corresponding displayPages index
            const contentEntries = displayPages
              .map((e, i) => ({ e, i }))
              .filter(({ e }) => e.kind === "content");
            const target = contentEntries[lp];
            if (target !== undefined) {
              setCurrentPageIndex(target.i);
              pageUpsertSkipRef.current = true;
            }
          }

          // Sync completion status if needed
          if (!skipCompletionSyncRef.current) {
            const isBackendCompleted = Boolean(p?.is_completed);
            const isLocalCompleted = isCompleted(lessonId);
            if (isBackendCompleted !== isLocalCompleted) {
              toggleComplete(lessonId);
            }
          }
          skipCompletionSyncRef.current = false;
        }
      })
      .catch((err) => console.warn("Progress fetch failed:", err));

    return () => {
      mounted = false;
    };
  }, [pages.length, lessonId, treeId, progressLoaded, userId, hasPrimerPage]); // eslint-disable-line react-hooks/exhaustive-deps

  // Upsert Progress on Page Change
  useEffect(() => {
    if (!pages.length || !effectiveTreeId || !lessonId) return;
    if (!userId) return;

    // Clear selection on page change
    setSelection({ text: "", context: "" });

    // Only upsert progress when on a content page
    if (currentEntry?.kind !== "content") {
      return;
    }

    if (pageUpsertSkipRef.current) {
      pageUpsertSkipRef.current = false;
      return;
    }

    // Compute content-only position and percentage from displayPages
    const contentSeen = displayPages
      .slice(0, currentPageIndex + 1)
      .filter((e) => e.kind === "content").length;
    const contentEntries = displayPages.filter((e) => e.kind === "content");
    const contentPosition = contentSeen - 1;
    const percent =
      contentEntries.length === 0
        ? 0
        : Math.round((contentSeen / contentEntries.length) * 100);

    if (contentPosition < 0) {
      return;
    }

    upsertUserProgress({
      user_id: userId,
      hikmah_tree_id: Number(effectiveTreeId),
      lesson_id: Number(lessonId),
      last_position: contentPosition,
      percent_complete: percent,
    }).catch((err) => console.warn("Progress upsert failed:", err));
  }, [
    currentPageIndex,
    pages.length,
    lessonId,
    effectiveTreeId,
    userId,
    currentEntry,
    displayPages,
  ]);

  const handleNextPage = () => {
    if (currentPageIndex < totalPages - 1) {
      setCurrentPageIndex((i) => i + 1);
    }
  };

  const handlePrevPage = () => {
    if (currentPageIndex > 0) {
      setCurrentPageIndex((i) => i - 1);
    }
  };

  const handleCompleteAndNext = async () => {
    if (!done) {
      skipCompletionSyncRef.current = true;
      toggleComplete(lessonId!);
    }

    try {
      // Optimistic upsert
      if (userId && effectiveTreeId) {
        upsertUserProgress({
          user_id: userId,
          hikmah_tree_id: Number(effectiveTreeId),
          lesson_id: Number(lessonId),
          is_completed: true,
          percent_complete: 100,
        }).catch((err) => console.warn("Progress complete upsert failed:", err));
      }
    } catch {}

    if (nextLesson) {
      // Replace current screen with next lesson to avoid stack buildup if user reads many lessons
      router.replace({
        pathname: "/hikmah/lesson/[lessonId]",
        params: { lessonId: nextLesson.id, treeId: effectiveTreeId },
      });
    } else {
      router.back();
    }
  };

  if (loading || !lesson || !tree) {
    return (
      <ThemedView style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <LoadErrorState
            error={error}
            onBack={handleBack}
            onRetry={() => setReloadKey((k) => k + 1)}
          />
        )}
      </ThemedView>
    );
  }

  const hasSelection = !!selection.text;
  const isLastPage = totalPages > 0 && currentPageIndex >= totalPages - 1;
  const safeTotalPages = Math.max(totalPages, 1);
  const safeCurrentPage = Math.min(currentPageIndex + 1, safeTotalPages);
  const lessonProgressValue =
    totalPages > 0 ? (safeCurrentPage / safeTotalPages) * 100 : 0;
  const lessonProgressLabel = t("hikmah.pageOf", {
    current: safeCurrentPage,
    total: safeTotalPages,
  });
  const desktopRailOffset = isDesktop
    ? Math.max((width - readingMaxWidth) / 2 + 20, 20)
    : 20;

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.iconButton, { backgroundColor: colors.panel }]}
        >
          <DirectionalIcon name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>

        <View style={styles.headerContent}>
          <ThemedText type="defaultSemiBold" numberOfLines={1}>
            {lesson.title}
          </ThemedText>
          <ProgressBar
            compact
            value={lessonProgressValue}
            label={lessonProgressLabel}
          />
        </View>

        <View style={{ width: 40 }} />
      </View>

      {/* Content Area */}
      <View
        style={[
          styles.contentContainer,
          isDesktop && { maxWidth: readingMaxWidth, alignSelf: "center", width: "100%" },
        ]}
      >
        {currentEntry?.kind === "primer" ? (
          <LessonPrimerPage
            lessonTitle={lesson.title}
            baselineBullets={baselinePrimerBullets}
            baselineLoading={baselinePrimerLoading}
            personalizedBullets={personalizedPrimerBullets}
            personalizedLoading={personalizedPrimerLoading}
            personalizedUnavailable={personalizedPrimerUnavailable}
            onStartLesson={() =>
              setCurrentPageIndex(totalPages > 1 ? 1 : 0)
            }
          />
        ) : currentEntry?.kind === "quiz" ? (
          <LessonQuizPage
            lessonContentId={currentEntry.lessonContentId}
            questions={currentEntry.questions}
            userId={userId}
            onContinue={isLastPage ? handleCompleteAndNext : handleNextPage}
          />
        ) : currentEntry?.kind === "content" && Platform.OS === "web" ? (
          <LessonContentMarkdownRenderer
            markdown={currentEntry.content.content_body}
            onSelectionChange={setSelection}
          />
        ) : currentEntry?.kind === "content" ? (
          <LessonContentWebView
            markdown={currentEntry.content.content_body}
            onSelectionChange={setSelection}
          />
        ) : (
          <View style={styles.center}>
            <ThemedText style={{ color: colors.textSecondary }}>
              {t("hikmah.contentComingSoon")}
            </ThemedText>
          </View>
        )}
      </View>

      {/* Bottom Controls (Navigation + Completion) — hidden on quiz pages (quiz has own nav) */}
      {currentEntry?.kind !== "quiz" && <View
        style={[
          styles.bottomControls,
          { backgroundColor: colors.panel, borderTopColor: colors.border },
          isDesktop && { maxWidth: readingMaxWidth, alignSelf: "center", width: "100%" },
        ]}
      >
        <View style={styles.navRow}>
          <TouchableOpacity
            onPress={handlePrevPage}
            disabled={currentPageIndex === 0}
            style={[
              styles.navBtn,
              { opacity: currentPageIndex === 0 ? 0.3 : 1 },
            ]}
          >
            <DirectionalIcon name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>

          <View style={styles.pageIndicator}>
            {isLastPage ? (
              <TouchableOpacity
                onPress={() => {
                  if (!userId || !effectiveTreeId) return;
                  skipCompletionSyncRef.current = true;
                  toggleComplete(lessonId!);
                  upsertUserProgress({
                    user_id: userId,
                    hikmah_tree_id: Number(effectiveTreeId),
                    lesson_id: Number(lessonId),
                    is_completed: !done,
                    percent_complete: !done
                      ? 100
                      : (() => {
                          const seen = displayPages
                            .slice(0, currentPageIndex + 1)
                            .filter((e) => e.kind === "content").length;
                          const total = displayPages.filter(
                            (e) => e.kind === "content"
                          ).length;
                          return total === 0
                            ? 0
                            : Math.round((seen / total) * 100);
                        })(),
                  }).catch(console.warn);
                }}
                style={[
                  styles.completeBtn,
                  {
                    backgroundColor: done
                      ? colors.primary + "20"
                      : colors.panel,
                    borderColor: done ? colors.primary : colors.border,
                  },
                ]}
              >
                <ThemedText
                  style={{
                    color: done ? colors.primary : colors.textSecondary,
                    fontWeight: "600",
                    fontSize: 12,
                  }}
                >
                  {done ? t("hikmah.markedComplete") : t("hikmah.markComplete")}
                </ThemedText>
              </TouchableOpacity>
            ) : (
              <ThemedText style={{ color: colors.textSecondary, fontSize: 12 }}>
                {currentPageIndex + 1} / {Math.max(totalPages, 1)}
              </ThemedText>
            )}
          </View>

          {!isLastPage ? (
            <TouchableOpacity onPress={handleNextPage} style={styles.navBtn}>
              <DirectionalIcon name="chevron-forward" size={24} color={colors.text} />
            </TouchableOpacity>
          ) : nextLesson ? (
            <TouchableOpacity
              onPress={handleCompleteAndNext}
              style={styles.navBtn}
            >
              <DirectionalIcon
                name="play-skip-forward"
                size={24}
                color={colors.primary}
              />
            </TouchableOpacity>
          ) : (
            <View style={[styles.navBtn, { opacity: 0 }]} />
          )}
        </View>
      </View>}

      {/* Ask Deen FAB */}
      {currentEntry?.kind === "content" ? (
        <TouchableOpacity
          style={[
            styles.fab,
            {
              backgroundColor: colors.panel,
              borderColor: hasSelection ? colors.primary : colors.border,
              borderWidth: hasSelection ? 2 : 1,
              shadowColor: hasSelection ? colors.primary : "#000",
              shadowOpacity: hasSelection ? 0.3 : 0.2,
              right: desktopRailOffset,
            },
          ]}
          onPress={() => setModalVisible(true)}
          activeOpacity={0.8}
        >
          <View
            style={[
              styles.fabIcon,
              {
                backgroundColor: hasSelection
                  ? colors.primary
                  : colors.textSecondary,
              },
            ]}
          >
            <Image
              source={require("@/assets/images/deen-logo-icon.png")}
              style={{ width: 20, height: 20, tintColor: "#fff" }}
              resizeMode="contain"
            />
          </View>
          <ThemedText
            style={{
              fontWeight: "600",
              color: hasSelection ? colors.primary : colors.text,
            }}
          >
            {t("chat.askDeen")}
          </ThemedText>
        </TouchableOpacity>
      ) : null}

      <ElaborationModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        contextText={
          selection.context ||
          (currentEntry?.kind === "content"
            ? currentEntry.content.content_body
            : "") ||
          ""
        }
        lessonTitle={lesson.title}
        treeTitle={tree.title}
        lessonSummary={lesson.summary || ""}
        initialQuery={selection.text} // Pre-fill selected text if any? Or just use context?
        // In web app: selected text IS the query context, but user might want to ask "Explain this".
        // The web app sends `selected_text` as payload.
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    zIndex: 10,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerContent: {
    flex: 1,
    alignItems: "center",
    marginHorizontal: 12,
  },
  contentContainer: {
    flex: 1,
    // Remove padding here, handle in WebView CSS
  },
  bottomControls: {
    padding: 16,
    paddingBottom: 32,
    borderTopWidth: 1,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navBtn: {
    padding: 8,
  },
  pageIndicator: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  completeBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
  },
  fab: {
    position: "absolute",
    bottom: 100, // Raised above bottom controls
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 32,
    elevation: 4,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    borderWidth: 1,
  },
  fabIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
