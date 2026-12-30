import React, { useEffect, useRef, useState, useMemo } from "react";
import {
  StyleSheet,
  View,
  ScrollView,
  TouchableOpacity,
  Animated,
  Easing,
  Dimensions,
  Platform,
  Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import DirectionalIcon from "@/components/ui/DirectionalIcon";
import { ThemedView } from "@/components/themed-view";
import { ThemedText } from "@/components/themed-text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
  getHikmahTree,
  getLessonsByTreeId,
  HikmahTree,
  Lesson,
} from "@/utils/api";
import { useHikmahProgress } from "@/hooks/useHikmahProgress";
import { useLanguagePreference } from "@/hooks/use-language-preference";
import { useTranslation } from "react-i18next";
import LoadErrorState from "@/components/ui/LoadErrorState";
import PlatformBlurView from "@/components/ui/PlatformBlurView";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import LessonRowSkeleton from "@/components/hikmah/LessonRowSkeleton";
import PressableScale from "@/components/ui/PressableScale";
import ProgressPill from "@/components/ui/ProgressPill";
import ScrollArrow from "@/components/ui/ScrollArrow";
import { useDeenTheme } from "@/hooks/use-deen-theme";
import Reanimated, { FadeInDown } from "react-native-reanimated";
import { useResponsiveLayout } from "@/hooks/use-responsive-layout";

export default function TreeDetailScreen() {
  const { treeId } = useLocalSearchParams<{ treeId: string }>();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme];
  const insets = useSafeAreaInsets();
  const deen = useDeenTheme();
  const scrollRef = useRef<ScrollView>(null);
  const [scrollY, setScrollY] = useState(0);
  const [contentH, setContentH] = useState(0);
  const [viewportH, setViewportH] = useState(0);
  const { isDesktop, pagePadding, readingMaxWidth } = useResponsiveLayout();
  const { apiCode } = useLanguagePreference();
  const { t } = useTranslation();

  const [tree, setTree] = useState<HikmahTree | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    if (!treeId) return;

    Promise.all([
      getHikmahTree(treeId, { language: apiCode }),
      getLessonsByTreeId(Number(treeId), {
        order_by: "order_position",
        limit: 200,
        language: apiCode,
      }),
    ])
      .then(([t, ls]) => {
        if (!mounted) return;
        setTree(t);
        setLessons(Array.isArray(ls) ? ls : []);
      })
      .catch((err) => {
        if (!mounted) return;
        console.error("Failed to load tree details:", err);
        setError(err ?? new Error("Failed to load tree details."));
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [treeId, apiCode, reloadKey]);

  const sortedLessons = useMemo(() => {
    return lessons
      .slice()
      .sort((a, b) => a.order_position - b.order_position)
      .map((l) => ({
        id: String(l.id),
        title: l.title,
        estMinutes: l.estimated_minutes,
      }));
  }, [lessons]);

  // Pass tree with lessons attached for progress computation
  const treeWithLessons = useMemo(() => {
    if (!tree) return null;
    return {
      ...tree,
      lessons: sortedLessons.map((l) => ({ id: l.id, title: l.title })),
    };
  }, [tree, sortedLessons]);

  const { isCompleted, completedCount, total } =
    useHikmahProgress(treeWithLessons);
  // The first unfinished lesson is highlighted as "Up next".
  const nextLessonId = sortedLessons.find((l) => !isCompleted(l.id))?.id;

  const headerPaddingTop = Math.max(
    insets.top + 12,
    Platform.OS === "ios" ? 64 : 32
  );
  const estimatedHeaderOffset = headerPaddingTop + 72;
  const contentTopOffset = (headerHeight || estimatedHeaderOffset) + 16;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/hikmah");
    }
  };

  if (!loading && !tree) {
    return (
      <ThemedView style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />
        <LoadErrorState
          error={error}
          onBack={handleBack}
          onRetry={() => setReloadKey((k) => k + 1)}
        />
      </ThemedView>
    );
  }

  if (loading || !tree) {
    return (
      <ThemedView style={styles.container}>
        <Stack.Screen options={{ headerShown: false }} />

        {/* Custom Header — mirrors loaded state to prevent header pop-in */}
        <PlatformBlurView
          intensity={60}
          tint={colorScheme === "dark" ? "dark" : "light"}
          style={[
            styles.header,
            {
              borderBottomColor: colors.border,
              paddingTop: headerPaddingTop,
            },
          ]}
        >
          <View
            style={[
              styles.headerContent,
              isDesktop && { maxWidth: readingMaxWidth, alignSelf: "center", width: "100%" },
            ]}
          >
            <View style={styles.headerLeft}>
              <TouchableOpacity
                onPress={() => router.back()}
                style={[
                  styles.backButton,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.panel,
                  },
                ]}
                activeOpacity={0.8}
              >
                <DirectionalIcon name="arrow-back" size={20} color={colors.text} />
              </TouchableOpacity>
              <Image
                source={require("@/assets/images/deen-logo-icon.png")}
                style={styles.headerLogo}
              />
              <View
                style={{
                  width: 140,
                  height: 18,
                  borderRadius: 4,
                  backgroundColor: colors.hoverBg,
                }}
              />
            </View>
          </View>
        </PlatformBlurView>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: headerPaddingTop + 72 + 16,
              paddingHorizontal: pagePadding,
            },
            isDesktop && {
              maxWidth: readingMaxWidth,
              alignSelf: "center",
              width: "100%",
            },
          ]}
          scrollEnabled={false}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero card skeleton with its own shimmer sweep */}
          <HeroCardSkeletonInner colors={colors} colorScheme={colorScheme} />

          {/* Lesson row skeletons */}
          <View style={{ gap: 12 }}>
            <LessonRowSkeleton />
            <LessonRowSkeleton />
            <LessonRowSkeleton />
            <LessonRowSkeleton />
          </View>
        </ScrollView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Custom Header */}
      <PlatformBlurView
        intensity={60}
        tint={colorScheme === "dark" ? "dark" : "light"}
        style={[
          styles.header,
          {
            borderBottomColor: colors.border,
            paddingTop: headerPaddingTop,
          },
        ]}
        onLayout={({ nativeEvent }) =>
          setHeaderHeight(nativeEvent.layout.height)
        }
      >
        <View
          style={[
            styles.headerContent,
            isDesktop && { maxWidth: readingMaxWidth, alignSelf: "center", width: "100%" },
          ]}
        >
          <View style={styles.headerLeft}>
            <TouchableOpacity
              onPress={() => router.back()}
              style={[
                styles.backButton,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.panel,
                },
              ]}
              activeOpacity={0.8}
            >
              <DirectionalIcon name="arrow-back" size={20} color={colors.text} />
            </TouchableOpacity>
            <Image
              source={require("@/assets/images/deen-logo-icon.png")}
              style={styles.headerLogo}
            />
            <ThemedText
              type="subtitle"
              numberOfLines={1}
              style={[styles.headerTitle, { color: colors.text }]}
            >
              {tree.title}
            </ThemedText>
          </View>
        </View>
      </PlatformBlurView>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        onScroll={(e) => setScrollY(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={64}
        onContentSizeChange={(_, h) => setContentH(h)}
        onLayout={(e) => setViewportH(e.nativeEvent.layout.height)}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: contentTopOffset, paddingHorizontal: pagePadding, paddingBottom: 120 },
          isDesktop && {
            maxWidth: readingMaxWidth,
            alignSelf: "center",
            width: "100%",
          },
        ]}
      >
        {/* Hero / Summary Card */}
        <Reanimated.View
          entering={FadeInDown.duration(420)}
          style={[
            styles.heroCard,
            {
              backgroundColor: deen.surface,
              borderColor: deen.border,
              borderRadius: 26,
              shadowColor: "#1E2A25",
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: deen.scheme === "dark" ? 0 : 0.07,
              shadowRadius: 20,
            },
          ]}
        >
          <ThemedText type="title" style={styles.treeTitle}>
            {tree.title}
          </ThemedText>

          {tree.summary && (
            <View style={styles.summaryContainer}>
              <ThemedText
                style={[styles.summaryText, { color: colors.textSecondary }]}
                numberOfLines={isSummaryExpanded ? undefined : 3}
              >
                {tree.summary}
              </ThemedText>
              <TouchableOpacity
                onPress={() => setIsSummaryExpanded(!isSummaryExpanded)}
                style={styles.readMoreBtn}
              >
                <ThemedText style={{ color: colors.primary, fontSize: 12 }}>
                  {isSummaryExpanded ? t("hikmah.readLess") : t("hikmah.readMore")}
                </ThemedText>
              </TouchableOpacity>
            </View>
          )}

          {/* Meta Info */}
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons
                name="document-text-outline"
                size={16}
                color={colors.primary}
              />
              <ThemedText style={{ color: colors.textSecondary, fontSize: 12 }}>
                {total} {t("homeScreen.lessonUnit", { count: total })}
              </ThemedText>
            </View>
            {completedCount > 0 && (
              <View style={styles.metaItem}>
                <Ionicons
                  name="checkmark-circle"
                  size={16}
                  color={colors.primary}
                />
                <ThemedText
                  style={{ color: colors.textSecondary, fontSize: 12 }}
                >
                  {completedCount} {t("hikmah.completed")}
                </ThemedText>
              </View>
            )}
          </View>

          {/* Progress */}
          {total > 0 && (
            <View style={{ marginTop: 14 }}>
              <ProgressPill
                done={completedCount}
                total={total}
                unit={t("homeScreen.lessonUnit", { count: total })}
                trackColor={deen.scheme === "dark" ? "rgba(255,255,255,0.06)" : deen.bg}
                fillColor={deen.accent}
                textColor={deen.text}
                mutedColor={deen.textMuted}
              />
            </View>
          )}
        </Reanimated.View>

        {/* Lessons List */}
        <View style={styles.lessonsList}>
          {sortedLessons.length === 0 ? (
            <View style={[styles.emptyCard, { borderColor: colors.border }]}>
              <ThemedText style={{ color: colors.textSecondary }}>
                {t("hikmah.lessonsComing")}
              </ThemedText>
            </View>
          ) : (
            sortedLessons.map((lesson, idx) => {
              const done = isCompleted(lesson.id);
              const isNext = lesson.id === nextLessonId;
              return (
                <Reanimated.View
                  key={lesson.id}
                  entering={FadeInDown.delay(120 + Math.min(idx, 8) * 60).springify().damping(20).stiffness(160)}
                >
                <PressableScale
                  scaleTo={0.97}
                  accessibilityRole="button"
                  accessibilityLabel={[
                    t("hikmah.lessonLabel", { number: idx + 1, title: lesson.title }),
                    done ? t("hikmah.completed") : isNext ? t("hikmah.upNext") : "",
                  ].filter(Boolean).join(", ")}
                  style={[
                    styles.lessonItem,
                    {
                      borderColor: isNext ? deen.accent : done ? deen.accent + "50" : deen.border,
                      borderWidth: isNext ? 1.5 : 1,
                      backgroundColor: deen.surface,
                      borderRadius: 20,
                    },
                  ]}
                  onPress={() =>
                    router.push(`/hikmah/lesson/${lesson.id}?treeId=${tree.id}`)
                  }
                >
                  <View style={styles.lessonLeft}>
                    <View
                      style={[
                        styles.indexBadge,
                        {
                          borderColor: done ? colors.primary : colors.border,
                          backgroundColor: done
                            ? colors.primary + "20"
                            : "transparent",
                        },
                      ]}
                    >
                      <ThemedText
                        style={{
                          color: done ? colors.primary : colors.textSecondary,
                          fontSize: 12,
                          fontWeight: "600",
                        }}
                      >
                        {idx + 1}
                      </ThemedText>
                    </View>
                    <View style={styles.lessonInfo}>
                      <ThemedText
                        type="defaultSemiBold"
                        style={styles.lessonTitle}
                      >
                        {lesson.title}
                      </ThemedText>
                      {isNext ? (
                        <ThemedText style={{ color: deen.accent, fontSize: 12, fontWeight: "600" }}>
                          {t("hikmah.upNext")}
                        </ThemedText>
                      ) : null}
                      {lesson.estMinutes ? (
                        <ThemedText
                          style={{ color: colors.textSecondary, fontSize: 11 }}
                        >
                          {t("hikmah.minRead", { count: lesson.estMinutes })}
                        </ThemedText>
                      ) : null}
                    </View>
                  </View>

                  {done && (
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={colors.primary}
                    />
                  )}
                  {!done && (
                    <DirectionalIcon name="chevron-forward" size={18} color={isNext ? deen.accent : deen.textMuted} />
                  )}
                </PressableScale>
                </Reanimated.View>
              );
            })
          )}
        </View>
      </ScrollView>
      <ScrollArrow
        offsetY={scrollY}
        contentHeight={contentH}
        viewportHeight={viewportH}
        onScrollTo={(y) => scrollRef.current?.scrollTo({ y, animated: true })}
        bottom={insets.bottom + 20}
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
  },
  header: {
    borderBottomWidth: 1,
    paddingHorizontal: 20,
    paddingBottom: 14,
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    overflow: "hidden",
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerLogo: {
    width: 26,
    height: 26,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  heroCard: {
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    marginBottom: 24,
    overflow: "hidden",
  },
  treeTitle: {
    marginBottom: 12,
    fontSize: 24,
  },
  summaryContainer: {
    marginBottom: 16,
  },
  summaryText: {
    fontSize: 14,
    lineHeight: 22,
  },
  readMoreBtn: {
    marginTop: 8,
  },
  metaRow: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 20,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  progressContainer: {
    height: 6,
    borderRadius: 3,
    width: "100%",
    marginBottom: 8,
    overflow: "hidden",
  },
  progressBar: {
    height: "100%",
    borderRadius: 3,
  },
  percentText: {
    fontSize: 11,
    fontWeight: "600",
  },
  lessonsList: {
    gap: 12,
  },
  lessonItem: {
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  lessonLeft: {
    flexDirection: "row",
    gap: 12,
    flex: 1,
  },
  indexBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  lessonInfo: {
    flex: 1,
    justifyContent: "center",
  },
  lessonTitle: {
    fontSize: 16,
    marginBottom: 4,
  },
  emptyCard: {
    padding: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    borderStyle: "dashed",
  },
  heroSkeletonTitle: {
    width: "70%",
    height: 28,
    borderRadius: 4,
    marginBottom: 12,
  },
  heroSkeletonLine: {
    height: 12,
    borderRadius: 4,
    marginBottom: 8,
  },
  heroSkeletonMetaRow: {
    flexDirection: "row",
    gap: 16,
    marginTop: 8,
    marginBottom: 20,
  },
  heroSkeletonMetaPill: {
    width: 72,
    height: 14,
    borderRadius: 4,
  },
  heroSkeletonProgress: {
    height: 6,
    borderRadius: 3,
    width: "100%",
  },
  shimmerContainer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
  },
  shimmerGradient: {
    flex: 1,
  },
});

// ---- Hero card skeleton (inline, loading-only) ----

const HERO_SHIMMER_WIDTH = 200;
const HERO_CARD_MAX_WIDTH = Dimensions.get("window").width;

interface HeroCardSkeletonInnerProps {
  colors: typeof Colors.light;
  colorScheme: "light" | "dark";
}

function HeroCardSkeletonInner({
  colors,
  colorScheme,
}: HeroCardSkeletonInnerProps) {
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 1400,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => {
      loop.stop();
      shimmerAnim.setValue(0);
    };
  }, [shimmerAnim]);

  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-HERO_SHIMMER_WIDTH, HERO_CARD_MAX_WIDTH],
  });

  const highlightColor =
    colorScheme === "dark"
      ? "rgba(255,255,255,0.06)"
      : "rgba(255,255,255,0.65)";
  const transparentColor = "rgba(255,255,255,0)";

  return (
    <View
      style={[
        styles.heroCard,
        {
          backgroundColor: colors.panel,
          borderColor: colors.border,
          overflow: "hidden",
        },
      ]}
    >
      <View
        style={[
          styles.heroSkeletonTitle,
          { backgroundColor: colors.hoverBg },
        ]}
      />
      <View
        style={[
          styles.heroSkeletonLine,
          { backgroundColor: colors.hoverBg, width: "95%" },
        ]}
      />
      <View
        style={[
          styles.heroSkeletonLine,
          { backgroundColor: colors.hoverBg, width: "90%" },
        ]}
      />
      <View
        style={[
          styles.heroSkeletonLine,
          { backgroundColor: colors.hoverBg, width: "60%" },
        ]}
      />

      <View style={styles.heroSkeletonMetaRow}>
        <View
          style={[
            styles.heroSkeletonMetaPill,
            { backgroundColor: colors.hoverBg },
          ]}
        />
        <View
          style={[
            styles.heroSkeletonMetaPill,
            { backgroundColor: colors.hoverBg },
          ]}
        />
      </View>

      <View
        style={[
          styles.heroSkeletonProgress,
          { backgroundColor: colors.border },
        ]}
      />

      <Animated.View
        style={[
          styles.shimmerContainer,
          {
            width: HERO_SHIMMER_WIDTH,
            transform: [{ translateX }],
          },
        ]}
        pointerEvents="none"
      >
        <LinearGradient
          colors={[transparentColor, highlightColor, transparentColor]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.shimmerGradient}
        />
      </Animated.View>
    </View>
  );
}
