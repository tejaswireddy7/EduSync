import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowCounterclockwise,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BriefcaseFill,
  Bullseye,
  CalendarEvent,
  Check2,
  CheckCircleFill,
  ChevronLeft,
  ChevronRight,
  Clock,
  CodeSlash,
  Compass,
  Eye,
  EyeSlash,
  FileEarmarkText,
  Fire,
  GripVertical,
  JournalCheck,
  LightningChargeFill,
  PlayFill,
  PlusLg,
  QuestionCircle,
  QuestionCircleFill,
  Sliders,
  Stars,
  TrophyFill,
} from "react-bootstrap-icons";
import { useDashboardStore } from "@/lib/store";
import { useProgress } from "@/lib/useProgress";
import { fetchDBAssessments, fetchDBResources } from "@/lib/supabase-db";
import { supabase } from "@/lib/supabase";
import { withTimeoutAndAbort } from "@/lib/route-resilience";
import { discoverAIWebResources } from "@/lib/ai-resource-curator";
import { getCourseVideoModules } from "@/lib/course-catalog";
import { SKILLS_TAXONOMY } from "@/lib/onboarding-engine";
import { loadLearningPlanLocal, loadOnboardingDraft } from "@/lib/onboarding-storage";
import { loadProfileExtension } from "@/components/profile/ProfileTypes";
import {
  computeCareerReadiness,
  DashboardCourseItem,
  DashboardDeadlineItem,
  DashboardSectionId,
  DashboardSectionPref,
  DEFAULT_DASHBOARD_LAYOUT,
  loadDashboardLayout,
  pickDashboardUpNext,
  prepareDashboardCourses,
  prepareDashboardDeadlines,
  saveDashboardLayout,
} from "@/lib/dashboard-helpers";
import {
  addResourceToTodayPlan,
  enrichResource,
  EnrichedResource,
  isValidPublishedResource,
  loadLibraryState,
  saveLibraryState,
} from "@/components/resources/ResourceTypes";
import { ResourceCard } from "@/components/resources/ResourceCard";
import { AppErrorBoundary } from "@/components/RouteFallbacks";
import { AnimatedNumber, StreakFlame } from "@/components/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress, ProgressRing } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { CourseCard, CourseCardSkeleton } from "./CourseCard";

function SectionHeader({
  title,
  subtitle,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="font-display text-lg font-bold tracking-tight text-text">
          {title}
        </h2>
        {subtitle && <p className="text-xs text-text-muted">{subtitle}</p>}
      </div>
      {rightAction}
    </div>
  );
}

function AssessmentTypeIcon({ type }: { type: string }) {
  if (type === "Coding") return <CodeSlash className="h-4 w-4 text-primary" aria-hidden="true" />;
  if (type === "Project" || type === "Essay") {
    return <FileEarmarkText className="h-4 w-4 text-primary" aria-hidden="true" />;
  }
  if (type === "Exam") return <JournalCheck className="h-4 w-4 text-primary" aria-hidden="true" />;
  return <QuestionCircleFill className="h-4 w-4 text-primary" aria-hidden="true" />;
}

/**
 * Accessible horizontal snap-scroll carousel with edge fade masks,
 * desktop Prev/Next buttons, page dots, hidden scrollbar, and keyboard arrow support.
 */
function CourseCarousel({
  courses,
  mode,
  loading,
  emptyState,
  onPrimaryAction,
  ariaLabel,
}: {
  courses: DashboardCourseItem[];
  mode: "continue" | "recommended";
  loading?: boolean;
  emptyState?: React.ReactNode;
  onPrimaryAction: (course: DashboardCourseItem) => void;
  ariaLabel: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [pageIdx, setPageIdx] = useState(0);
  const totalPages = Math.max(1, Math.ceil(courses.length / 3));

  const scrollByCard = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
    const ratio = el.scrollLeft / maxScroll;
    setPageIdx(Math.min(totalPages - 1, Math.round(ratio * (totalPages - 1))));
  };

  if (loading && courses.length === 0) {
    return (
      <div className="flex gap-4 overflow-hidden">
        {[0, 1, 2].map((i) => (
          <CourseCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (courses.length === 0) {
    return <>{emptyState}</>;
  }

  return (
    <div
      className="relative space-y-3"
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") scrollByCard(-1);
        else if (e.key === "ArrowRight") scrollByCard(1);
      }}
    >
      <div className="relative">
        {/* Desktop edge fade masks */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden md:block absolute right-0 top-0 bottom-0 w-8 z-10 bg-gradient-to-l from-background to-transparent"
        />

        {/* Desktop navigation arrows */}
        {courses.length > 1 && (
          <div className="hidden md:flex items-center gap-1.5 absolute -top-10 right-0">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label={`Scroll ${ariaLabel} left`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:text-text hover:bg-surface-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label={`Scroll ${ariaLabel} right`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:text-text hover:bg-surface-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <div
          ref={scrollRef}
          role="region"
          aria-label={ariaLabel}
          tabIndex={0}
          onScroll={handleScroll}
          className="flex gap-4 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-1 pr-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
        >
          {courses.map((course) => (
            <CourseCard
              key={`${mode}-${course.title}`}
              course={course}
              mode={mode}
              onPrimaryAction={onPrimaryAction}
            />
          ))}
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
          {Array.from({ length: totalPages }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                const el = scrollRef.current;
                if (!el) return;
                const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
                el.scrollTo({
                  left: totalPages > 1 ? (maxScroll * idx) / (totalPages - 1) : 0,
                  behavior: "smooth",
                });
              }}
              className={cn(
                "h-1.5 rounded-full transition-all cursor-pointer",
                pageIdx === idx ? "w-5 bg-primary" : "w-1.5 bg-border",
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function DashboardWebLower() {
  const store = useDashboardStore();
  const progress = useProgress();
  const navigate = useNavigate();

  const userId = progress.userId || undefined;
  const userEmail = store.user?.email || "";
  const focusDomain = store.surveyAnswers?.focusDomain || "Frontend";
  const proficiency = store.surveyAnswers?.proficiency || "Beginner";

  const [layout, setLayout] = useState<DashboardSectionPref[]>(() =>
    loadDashboardLayout(userId),
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [draggedSectionId, setDraggedSectionId] = useState<DashboardSectionId | null>(null);
  const [confirmEnrollCourse, setConfirmEnrollCourse] = useState<DashboardCourseItem | null>(null);
  const [enrolling, setEnrolling] = useState(false);
  const [howCalcOpen, setHowCalcOpen] = useState(false);

  // Deadlines read-only state (matching Assessments page)
  const [deadlines, setDeadlines] = useState<DashboardDeadlineItem[]>(() => {
    if (typeof window !== "undefined" && window.localStorage && userId) {
      try {
        const cached = window.localStorage.getItem(`assessments_${userId}_${focusDomain}`);
        if (cached) return prepareDashboardDeadlines(JSON.parse(cached));
      } catch {}
    }
    return [];
  });
  const [deadlinesLoading, setDeadlinesLoading] = useState(false);
  const [deadlinesError, setDeadlinesError] = useState<string | null>(null);

  // Compact Resource Strip state
  const [resourceItems, setResourceItems] = useState<EnrichedResource[]>([]);
  const [libraryState, setLibraryState] = useState(() => loadLibraryState(userId));

  useEffect(() => {
    setLayout(loadDashboardLayout(userId));
    setLibraryState(loadLibraryState(userId));
  }, [userId]);

  // Read-only Deadlines loader (never mutates XP or triggers penalties)
  const loadDeadlinesReadOnly = useCallback(async () => {
    setDeadlinesError(null);
    setDeadlinesLoading(deadlines.length === 0);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const uid = user?.id || userId;
      if (!uid) {
        setDeadlinesLoading(false);
        return;
      }
      const list = await withTimeoutAndAbort(
        () => fetchDBAssessments(uid, focusDomain, proficiency),
        10_000,
        "Upcoming deadlines",
      );
      setDeadlines(prepareDashboardDeadlines(list));
    } catch (err: any) {
      setDeadlinesError(err?.message || "Could not load upcoming deadlines.");
    } finally {
      setDeadlinesLoading(false);
    }
  }, [userId, focusDomain, proficiency, deadlines.length]);

  useEffect(() => {
    void loadDeadlinesReadOnly();
  }, [userId, focusDomain, proficiency]);

  // Read-only Resource strip loader (real sources only)
  const loadResourcesReadOnly = useCallback(async () => {
    try {
      const aiWeb = discoverAIWebResources({
        domain: focusDomain,
        level: proficiency,
        resourceType: "All types",
        query: "",
        sortBy: "Trending",
      });
      let dbMapped: any[] = [];
      try {
        const dbRes = await withTimeoutAndAbort(() => fetchDBResources(), 10_000, "Resource strip");
        dbMapped = dbRes.map((x: any) => ({
          id: x.id,
          title: x.title,
          subject: x.subject,
          level: x.level,
          type: x.type,
          rating: x.rating,
          downloads: x.downloads,
          author: x.author || "Community Contributor",
          url: x.file_content?.startsWith("http") ? x.file_content : undefined,
          fileName: x.file_name,
          is_ai_curated: false,
        }));
      } catch {}

      const merged = [...dbMapped, ...aiWeb]
        .filter((item) => isValidPublishedResource(item))
        .map((item) =>
          enrichResource(item, {
            pendingIds: new Set(libraryState.pendingIds),
            activeUserId: userId,
          }),
        );

      // Prefer saved or matching domain items, max 3
      const savedIds = new Set(libraryState.savedIds);
      const sorted = merged.sort((a, b) => {
        const aSaved = savedIds.has(a.id) ? 1 : 0;
        const bSaved = savedIds.has(b.id) ? 1 : 0;
        if (aSaved !== bSaved) return bSaved - aSaved;
        const aMatch = a.subject.toLowerCase().includes(focusDomain.toLowerCase()) ? 1 : 0;
        const bMatch = b.subject.toLowerCase().includes(focusDomain.toLowerCase()) ? 1 : 0;
        return bMatch - aMatch;
      });
      const seen = new Set<string>();
      const uniqueTop: EnrichedResource[] = [];
      for (const r of sorted) {
        if (!seen.has(r.title)) {
          seen.add(r.title);
          uniqueTop.push(r);
        }
        if (uniqueTop.length >= 3) break;
      }
      setResourceItems(uniqueTop);
    } catch {}
  }, [focusDomain, proficiency, libraryState.savedIds]);

  useEffect(() => {
    void loadResourcesReadOnly();
  }, [loadResourcesReadOnly]);

  // Derived data (read-only)
  const activePlan = useMemo(() => loadLearningPlanLocal(userId), [userId, store.lastSurveyDate]);
  const onboardingDraft = useMemo(() => loadOnboardingDraft(userId), [userId, store.lastSurveyDate]);
  const profileExt = useMemo(
    () => loadProfileExtension(userId, progress.userName, userEmail, focusDomain),
    [userId, progress.userName, userEmail, focusDomain],
  );

  const { inProgress, recommended } = useMemo(
    () =>
      prepareDashboardCourses(
        store.enrolledCourses || [],
        store.suggestedCourses?.length
          ? store.suggestedCourses
          : store.recommendations?.courses || [],
        activePlan?.items || [],
      ),
    [store.enrolledCourses, store.suggestedCourses, store.recommendations, activePlan],
  );

  const nextPlanSession = useMemo(() => {
    if (!activePlan || activePlan.status !== "active") return null;
    return activePlan.weeklySchedule.find((s) => !s.completed) || activePlan.weeklySchedule[0] || null;
  }, [activePlan]);

  const upNext = useMemo(
    () =>
      pickDashboardUpNext({
        activePlanSession: nextPlanSession,
        topInProgressCourse: inProgress[0] || null,
        nearestDeadline: deadlines[0] || null,
      }),
    [nextPlanSession, inProgress, deadlines],
  );

  // Build combined verified + self-rated skills map for Career Readiness
  const combinedSkillLevels = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [k, v] of Object.entries(onboardingDraft.skillLevels || {})) {
      if (typeof v?.level === "number") map[k] = Math.max(map[k] ?? 0, v.level);
    }
    for (const ps of profileExt.skills || []) {
      const match = SKILLS_TAXONOMY.find(
        (t) =>
          t.name.toLowerCase().includes(ps.name.toLowerCase()) ||
          ps.name.toLowerCase().includes(t.id.replace("_", " ")),
      );
      if (match) map[match.id] = Math.max(map[match.id] ?? 0, ps.proficiency);
    }
    return map;
  }, [onboardingDraft.skillLevels, profileExt.skills]);

  const assessmentsPassedCount = useMemo(() => {
    if (typeof window === "undefined" || !window.localStorage || !userId) return 0;
    try {
      const raw = window.localStorage.getItem(`assessments_${userId}_${focusDomain}`);
      if (!raw) return 0;
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list.filter((a: any) => a.status === "submitted").length : 0;
    } catch {
      return 0;
    }
  }, [userId, focusDomain]);

  const careerReadiness = useMemo(
    () =>
      computeCareerReadiness({
        targetRole:
          activePlan?.targetRole ||
          profileExt.targetRole ||
          (focusDomain === "Backend"
            ? "Backend Developer"
            : focusDomain === "Mobile"
              ? "Mobile Developer"
              : focusDomain === "AI"
                ? "ML/AI Engineer"
                : "Frontend Developer"),
        userSkillLevels: combinedSkillLevels,
        careerFitScore: progress.careerFitScore,
        assessmentsPassed: assessmentsPassedCount,
        nextCourseTitle: inProgress[0]?.title || recommended[0]?.title,
        nextAssessmentTitle: deadlines[0]?.title,
      }),
    [
      activePlan?.targetRole,
      profileExt.targetRole,
      focusDomain,
      combinedSkillLevels,
      progress.careerFitScore,
      assessmentsPassedCount,
      inProgress,
      recommended,
      deadlines,
    ],
  );

  // This Week stats (real XP transactions + streak milestone + next 3 badges)
  const weeklyGoalHours = store.recommendations?.weeklyHoursTarget || activePlan?.hoursPerWeek || 5;
  const completedSessionMins = (activePlan?.weeklySchedule || [])
    .filter((s) => s.completed)
    .reduce((sum, s) => sum + s.durationMinutes, 0);
  const loggedWeeklyHours = Math.round((completedSessionMins / 60) * 10) / 10;

  const weeklyXpTotal = useMemo(() => {
    const sevenDaysAgo = Date.now() - 7 * 86_400_000;
    const txSum = (progress.xpTransactions || [])
      .filter((t) => new Date(t.created_at).getTime() >= sevenDaysAgo && t.delta > 0)
      .reduce((sum, t) => sum + t.delta, 0);
    return txSum > 0 ? txSum : progress.xp;
  }, [progress.xpTransactions, progress.xp]);

  const nextStreakMilestone =
    progress.streak < 7 ? 7 : progress.streak < 30 ? 30 : 60;

  const weekDaysActivity = useMemo(() => {
    const labels = ["M", "T", "W", "T", "F", "S", "S"];
    const jsDay = new Date().getDay(); // 0=Sun..6=Sat
    const todayMonIdx = jsDay === 0 ? 6 : jsDay - 1;
    return labels.map((label, idx) => {
      const daysAgo = todayMonIdx - idx;
      const done = daysAgo >= 0 && progress.streak > daysAgo;
      return {
        label,
        isToday: idx === todayMonIdx,
        done,
        missed: daysAgo > 0 && !done,
      };
    });
  }, [progress.streak]);

  const badgesSummary = useMemo(() => {
    const all = [
      {
        id: "first_course",
        title: "First Course Completed",
        req: "Complete 1 pathway course",
        cur: progress.coursesCompleted,
        max: 1,
        Icon: TrophyFill,
      },
      {
        id: "streak_7",
        title: "7-Day Study Streak",
        req: "Study 7 days in a row",
        cur: progress.streak,
        max: 7,
        Icon: Fire,
      },
      {
        id: "xp_1000",
        title: "1,000 XP Scholar",
        req: "Earn 1,000 total XP",
        cur: progress.xp,
        max: 1000,
        Icon: LightningChargeFill,
      },
      {
        id: "streak_30",
        title: "30-Day Habit",
        req: "Maintain a 30-day streak",
        cur: progress.streak,
        max: 30,
        Icon: Stars,
      },
    ];
    return {
      earned: all.filter((b) => b.cur >= b.max),
      nextThree: all.filter((b) => b.cur < b.max).slice(0, 3),
    };
  }, [progress.coursesCompleted, progress.streak, progress.xp]);

  const handleMoveSection = (id: DashboardSectionId, dir: -1 | 1) => {
    const idx = layout.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= layout.length) return;
    const copy = [...layout];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    setLayout(copy);
    saveDashboardLayout(userId, copy);
  };

  const handleToggleSectionVisible = (id: DashboardSectionId, visible: boolean) => {
    const next = layout.map((s) => (s.id === id ? { ...s, visible } : s));
    setLayout(next);
    saveDashboardLayout(userId, next);
  };

  const handleConfirmEnroll = async () => {
    if (!confirmEnrollCourse) return;
    setEnrolling(true);
    try {
      await store.enrollInCourse(confirmEnrollCourse.title);
      toast.success("Added to your plan", {
        description: `${confirmEnrollCourse.title} moved to Continue learning.`,
      });
      setConfirmEnrollCourse(null);
    } finally {
      setEnrolling(false);
    }
  };

  const enrollModules = confirmEnrollCourse
    ? getCourseVideoModules(confirmEnrollCourse.title) || []
    : [];

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pb-10 pt-4 md:px-6">
      {/* Top Customize Trigger Row */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-text-muted">
          Your personalised workspace
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setCustomizeOpen(true)}
          className="rounded-xl gap-1.5 text-xs"
        >
          <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Customize</span>
        </Button>
      </div>

      {/* Render Sections in User's Customized Order */}
      {layout
        .filter((s) => s.visible)
        .map((sec) => {
          if (sec.id === "up_next") {
            return (
              <AppErrorBoundary key={sec.id}>
                <section
                  aria-label="Up next recommended action"
                  className="rounded-2xl border border-primary/30 bg-surface p-5 sm:p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1.5 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="default" size="sm">
                          Up next
                        </Badge>
                        {upNext.durationLabel && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-text-muted">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{upNext.durationLabel}</span>
                          </span>
                        )}
                        {upNext.xpReward !== null && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning/10 px-2 py-0.5 text-[11px] font-bold text-warning">
                            <LightningChargeFill className="h-3 w-3" aria-hidden="true" />
                            <span>+{upNext.xpReward} XP</span>
                          </span>
                        )}
                      </div>
                      <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-text">
                        {upNext.title}
                      </h2>
                      <p className="text-sm text-text-muted">{upNext.why}</p>
                    </div>

                    <Button
                      size="lg"
                      onClick={() => {
                        if (upNext.route === "/course-learn" && upNext.courseTitle) {
                          navigate({
                            to: "/course-learn",
                            search: { course: upNext.courseTitle },
                          });
                        } else {
                          navigate({ to: upNext.route });
                        }
                      }}
                      className="rounded-xl font-bold gap-2 shrink-0"
                    >
                      <PlayFill className="h-4 w-4" aria-hidden="true" />
                      <span>{upNext.ctaLabel}</span>
                    </Button>
                  </div>
                </section>
              </AppErrorBoundary>
            );
          }

          if (sec.id === "learning_deadlines") {
            return (
              <AppErrorBoundary key={sec.id}>
                <section
                  aria-label="Continue learning and upcoming deadlines"
                  className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
                >
                  {/* LEFT (8 cols): Continue learning */}
                  <div className="lg:col-span-8 min-w-0 space-y-3">
                    <SectionHeader
                      title="Continue learning"
                      subtitle="Your active enrolled courses, ordered by recent progress"
                    />
                    <CourseCarousel
                      courses={inProgress}
                      mode="continue"
                      ariaLabel="Continue learning courses"
                      loading={store.isLoadingRecommendations}
                      onPrimaryAction={(course) =>
                        navigate({
                          to: "/course-learn",
                          search: { course: course.title },
                        })
                      }
                      emptyState={
                        <div className="rounded-2xl border border-border bg-surface p-6 text-center space-y-3">
                          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-surface-2 text-primary">
                            <Compass className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <div className="space-y-1">
                            <h3 className="font-display text-base font-bold text-text">
                              No courses in progress yet
                            </h3>
                            <p className="text-xs text-text-muted max-w-sm mx-auto">
                              Enroll in a recommended course below or launch your pathway builder to start tracking lessons.
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            onClick={() => navigate({ to: "/onboarding" })}
                            className="rounded-xl gap-1.5"
                          >
                            <PlusLg className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Pick a course</span>
                          </Button>
                        </div>
                      }
                    />
                  </div>

                  {/* RIGHT (4 cols): Deadlines + Weekly Goal Ring */}
                  <div className="lg:col-span-4 min-w-0 space-y-4">
                    <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-4">
                      <SectionHeader
                        title="Deadlines"
                        rightAction={
                          <button
                            type="button"
                            onClick={() => navigate({ to: "/assessments" })}
                            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                          >
                            View all
                          </button>
                        }
                      />

                      {deadlinesError ? (
                        <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs text-danger space-y-2">
                          <p>{deadlinesError}</p>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => void loadDeadlinesReadOnly()}
                            className="rounded-lg bg-surface text-text"
                          >
                            Retry
                          </Button>
                        </div>
                      ) : deadlinesLoading ? (
                        <div className="space-y-2.5">
                          {[0, 1, 2].map((i) => (
                            <Skeleton key={i} className="h-16 w-full rounded-xl" />
                          ))}
                        </div>
                      ) : deadlines.length === 0 ? (
                        <div className="rounded-xl border border-border bg-surface-2/40 p-4 text-center space-y-2">
                          <p className="text-sm font-bold text-text">Nothing due. Nice work</p>
                          <p className="text-xs text-text-muted">
                            Keep sharp with an untimed practice quiz anytime.
                          </p>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => navigate({ to: "/assessments" })}
                            className="rounded-lg"
                          >
                            Practice quizzes
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {deadlines.map((d) => (
                            <div
                              key={d.id}
                              onClick={() => navigate({ to: "/assessments" })}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  navigate({ to: "/assessments" });
                                }
                              }}
                              className={cn(
                                "flex items-center gap-3 rounded-xl border p-2.5 transition-colors cursor-pointer hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                d.isOverdue
                                  ? "border-warning/35 bg-warning/8"
                                  : "border-border bg-surface-2/35",
                              )}
                            >
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className={cn(
                                      "flex w-12 shrink-0 flex-col items-center justify-center rounded-lg border py-1 text-center",
                                      d.isOverdue
                                        ? "border-warning/40 bg-warning/12 text-warning"
                                        : "border-border bg-surface text-text",
                                    )}
                                  >
                                    <span className="text-[9px] font-bold tracking-wider uppercase">
                                      {d.weekday}
                                    </span>
                                    <span className="font-display text-base font-extrabold leading-tight tabular-nums">
                                      {d.day}
                                    </span>
                                    <span className="text-[9px] font-bold tracking-wider uppercase text-text-muted">
                                      {d.month}
                                    </span>
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent side="top">{d.fullDateWithYear}</TooltipContent>
                              </Tooltip>

                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex items-center gap-1.5">
                                  <AssessmentTypeIcon type={d.type} />
                                  <p className="truncate text-xs font-bold text-text">
                                    {d.title}
                                  </p>
                                </div>
                                <p
                                  className={cn(
                                    "text-[11px] font-medium truncate",
                                    d.isOverdue ? "text-warning" : "text-text-muted",
                                  )}
                                >
                                  {d.relativeLabel}
                                  {d.timeLimitLabel ? ` · ${d.timeLimitLabel}` : ""} · +{d.xpReward} XP
                                </p>
                              </div>

                              <Button
                                type="button"
                                size="xs"
                                variant={d.isOverdue ? "outline" : "default"}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate({ to: "/assessments" });
                                }}
                                className={cn(
                                  "shrink-0 rounded-lg",
                                  d.isOverdue ? "border-warning/40 text-warning hover:bg-warning/10" : "",
                                )}
                              >
                                {d.isOverdue
                                  ? "Catch up"
                                  : d.status === "in-progress"
                                    ? "Continue"
                                    : "Start"}
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Weekly Goal Ring Underneath Deadlines */}
                      <div className="flex items-center justify-between gap-3 border-t border-border pt-3.5">
                        <div className="flex items-center gap-3">
                          <ProgressRing
                            value={Math.min(100, Math.round((loggedWeeklyHours / Math.max(1, weeklyGoalHours)) * 100))}
                            size={46}
                            strokeWidth={5}
                          />
                          <div>
                            <p className="text-xs font-bold text-text">Weekly study goal</p>
                            <p className="text-[11px] text-text-muted tabular-nums">
                              {loggedWeeklyHours} of {weeklyGoalHours} hrs logged this week
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              </AppErrorBoundary>
            );
          }

          if (sec.id === "recommended") {
            return (
              <AppErrorBoundary key={sec.id}>
                <section aria-label="Recommended courses" className="space-y-3">
                  <SectionHeader
                    title="Recommended for you"
                    subtitle="Courses matched to your target role, skill baseline, and learning style"
                  />
                  <CourseCarousel
                    courses={recommended}
                    mode="recommended"
                    ariaLabel="Recommended courses"
                    loading={store.isLoadingRecommendations}
                    onPrimaryAction={(course) => setConfirmEnrollCourse(course)}
                    emptyState={
                      <div className="rounded-2xl border border-border bg-surface p-6 text-center space-y-2">
                        <p className="text-sm font-bold text-text">All catalog courses enrolled</p>
                        <p className="text-xs text-text-muted">
                          You have enrolled in every recommendation for your current pathway.
                        </p>
                      </div>
                    }
                  />
                </section>
              </AppErrorBoundary>
            );
          }

          if (sec.id === "career_readiness") {
            return (
              <AppErrorBoundary key={sec.id}>
                <section
                  aria-label="Career readiness"
                  className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs space-y-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary border border-primary/25">
                        <BriefcaseFill className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="font-display text-lg font-bold text-text">
                            Career readiness
                          </h2>
                          <Tooltip open={howCalcOpen} onOpenChange={setHowCalcOpen}>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => setHowCalcOpen((v) => !v)}
                                aria-label="How career readiness is calculated"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-muted hover:text-primary cursor-pointer"
                              >
                                <QuestionCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                <span className="underline">How is this calculated?</span>
                              </button>
                            </TooltipTrigger>
                            <TooltipContent side="top" className="max-w-xs text-xs leading-relaxed">
                              {careerReadiness.formulaExplanation}
                            </TooltipContent>
                          </Tooltip>
                        </div>
                        <p className="text-xs text-text-muted">
                          Target role: <strong className="text-text">{careerReadiness.targetRole}</strong>
                        </p>
                      </div>
                    </div>

                    {activePlan && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate({ to: "/onboarding" })}
                        className="rounded-xl gap-1.5 text-xs"
                      >
                        <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View my pathway</span>
                      </Button>
                    )}
                  </div>

                  {!careerReadiness.hasEnoughData ? (
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface-2/40 p-4">
                      <div className="space-y-1 max-w-xl">
                        <p className="text-sm font-bold text-text">Not enough data yet</p>
                        <p className="text-xs text-text-muted">
                          Rate at least 2 skills or complete a graded assessment to compute real Career Fit and role overlaps.
                        </p>
                      </div>
                      <Button
                        onClick={() => navigate({ to: "/onboarding" })}
                        className="rounded-xl gap-1.5 font-semibold"
                      >
                        <Bullseye className="h-4 w-4" aria-hidden="true" />
                        <span>Take skill check</span>
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      {/* Left: Readiness Ring & Next Best Step */}
                      <div className="lg:col-span-4 flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface-2/35 p-4">
                        <div className="flex items-center gap-4">
                          <ProgressRing
                            value={careerReadiness.readinessPct ?? 0}
                            size={68}
                            strokeWidth={6}
                          />
                          <div>
                            <p className="font-display text-2xl font-extrabold text-text tabular-nums">
                              {careerReadiness.readinessPct ?? 0}%
                            </p>
                            <p className="text-xs text-text-muted">Career Fit Score</p>
                          </div>
                        </div>
                        <div className="space-y-2 border-t border-border pt-3">
                          <p className="text-xs font-bold text-text">Next best step</p>
                          <p className="text-[11px] text-text-muted">
                            {careerReadiness.nextBestStep.detail}
                          </p>
                          <Button
                            size="sm"
                            onClick={() => {
                              if (
                                careerReadiness.nextBestStep.route === "/course-learn" &&
                                careerReadiness.nextBestStep.courseTitle
                              ) {
                                navigate({
                                  to: "/course-learn",
                                  search: { course: careerReadiness.nextBestStep.courseTitle },
                                });
                              } else {
                                navigate({ to: careerReadiness.nextBestStep.route });
                              }
                            }}
                            className="w-full rounded-xl gap-1.5 text-xs font-bold"
                          >
                            <span>{careerReadiness.nextBestStep.label}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>

                      {/* Middle: Top 3 Skills Still Needed */}
                      <div className="lg:col-span-4 space-y-3">
                        <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
                          Top skills still needed
                        </p>
                        {careerReadiness.skillsNeeded.length === 0 ? (
                          <p className="text-xs text-success font-medium">
                            You meet or exceed required levels on core role skills. Keep practicing to stay sharp.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            {careerReadiness.skillsNeeded.map((sk) => (
                              <div key={sk.skillId} className="space-y-1">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-text">{sk.skillName}</span>
                                  <span className="text-text-muted tabular-nums">{sk.pct}%</span>
                                </div>
                                <Progress value={sk.pct} size="sm" />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Right: Alternative Role Matches (real skill overlap only) */}
                      <div className="lg:col-span-4 space-y-3">
                        <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
                          Alternative roles (skill overlap)
                        </p>
                        {careerReadiness.alternativeRoles.length === 0 ? (
                          <p className="text-xs text-text-muted">
                            Rate more cross-domain skills in Profile to compare alternative tracks.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {careerReadiness.alternativeRoles.map((alt) => (
                              <div
                                key={alt.role}
                                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/40 px-3 py-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-text truncate">{alt.role}</p>
                                  <p className="text-[10px] text-text-muted truncate">
                                    {alt.topSkills.join(" · ")}
                                  </p>
                                </div>
                                <Badge variant="subtle" size="sm">
                                  {alt.matchPct}%
                                </Badge>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              </AppErrorBoundary>
            );
          }

          if (sec.id === "this_week") {
            return (
              <AppErrorBoundary key={sec.id}>
                <section
                  aria-label="This week XP, streak and badges"
                  className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-xs space-y-5"
                >
                  <SectionHeader
                    title="This week"
                    subtitle="Your study rhythm, XP earned, and next milestones"
                    rightAction={
                      <button
                        type="button"
                        onClick={() => navigate({ to: "/profile" })}
                        className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                      >
                        All badges
                      </button>
                    }
                  />

                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                    {/* XP + 7-day Streak */}
                    <div className="lg:col-span-5 space-y-4 rounded-xl border border-border bg-surface-2/35 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
                            <LightningChargeFill className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="font-display text-2xl font-extrabold text-text tabular-nums">
                              <AnimatedNumber value={weeklyXpTotal} suffix=" XP" />
                            </p>
                            <p className="text-xs text-text-muted">Earned over the last 7 days</p>
                          </div>
                        </div>
                        <StreakFlame streak={progress.streak} />
                      </div>

                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span className="text-text">7-day consistency</span>
                          <span className="text-text-muted tabular-nums">
                            {Math.max(0, nextStreakMilestone - progress.streak)} days to {nextStreakMilestone}-day milestone
                          </span>
                        </div>
                        <div className="grid grid-cols-7 gap-1.5">
                          {weekDaysActivity.map((d, idx) => (
                            <div
                              key={`${d.label}-${idx}`}
                              className={cn(
                                "flex h-9 flex-col items-center justify-center rounded-lg border text-[10px] font-bold",
                                d.done
                                  ? "border-success/40 bg-success/15 text-success"
                                  : d.isToday
                                    ? "border-primary/45 bg-primary/10 text-primary"
                                    : "border-border bg-surface text-text-muted",
                              )}
                            >
                              <span>{d.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Earned + Next 3 Badges with Progress Bars */}
                    <div className="lg:col-span-7 space-y-3">
                      {badgesSummary.earned.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pb-1">
                          {badgesSummary.earned.map((b) => {
                            const Icon = b.Icon;
                            return (
                              <span
                                key={b.id}
                                className="inline-flex items-center gap-1.5 rounded-full border border-success/35 bg-success/12 px-3 py-1 text-xs font-bold text-success"
                              >
                                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{b.title}</span>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
                        Next badges to unlock
                      </p>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        {badgesSummary.nextThree.map((b) => {
                          const Icon = b.Icon;
                          const pct = Math.min(100, Math.round((b.cur / Math.max(1, b.max)) * 100));
                          return (
                            <div
                              key={b.id}
                              className="flex flex-col justify-between rounded-xl border border-border bg-surface-2/35 p-3.5 space-y-2.5"
                            >
                              <div className="flex items-start gap-2.5">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface border border-border text-primary">
                                  <Icon className="h-4 w-4" aria-hidden="true" />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-text truncate">{b.title}</p>
                                  <p className="text-[11px] text-text-muted leading-snug">{b.req}</p>
                                </div>
                              </div>
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[10px] font-semibold text-text-muted tabular-nums">
                                  <span>Progress</span>
                                  <span>{b.cur} / {b.max}</span>
                                </div>
                                <Progress value={pct} size="sm" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </section>
              </AppErrorBoundary>
            );
          }

          if (sec.id === "resource_strip" && resourceItems.length > 0) {
            return (
              <AppErrorBoundary key={sec.id}>
                <section aria-label="From the Resource Hub" className="space-y-3">
                  <SectionHeader
                    title="From the Resource Hub"
                    subtitle="Curated references aligned with your goal and saved library"
                    rightAction={
                      <button
                        type="button"
                        onClick={() => navigate({ to: "/resources" })}
                        className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                      >
                        Explore all
                      </button>
                    }
                  />
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3 items-stretch">
                    {resourceItems.map((res) => (
                      <div key={res.id} className="min-w-0">
                        <ResourceCard
                          resource={res}
                          variant="compact"
                          isSaved={libraryState.savedIds.includes(res.id)}
                          isOpened={libraryState.openedHistory.some((h) => h.id === res.id)}
                          progress={libraryState.progressMap[res.id] || "not-started"}
                          collections={libraryState.customCollections}
                          onInspect={() => navigate({ to: "/resources" })}
                          onOpenExternal={(r) => {
                            if (r.url) window.open(r.url, "_blank", "noopener,noreferrer");
                            else navigate({ to: "/resources" });
                          }}
                          onToggleSave={(r) => {
                            const exists = libraryState.savedIds.includes(r.id);
                            const next = {
                              ...libraryState,
                              savedIds: exists
                                ? libraryState.savedIds.filter((id) => id !== r.id)
                                : [...libraryState.savedIds, r.id],
                            };
                            setLibraryState(next);
                            saveLibraryState(userId, next);
                            toast.success(exists ? "Removed from Saved" : "Saved to library");
                          }}
                          onDismiss={(r) => {
                            setResourceItems((prev) => prev.filter((item) => item.id !== r.id));
                          }}
                          onShare={async (r) => {
                            if (r.url) await navigator.clipboard?.writeText(r.url);
                            toast.success("Link copied");
                          }}
                          onCopyLink={async (r) => {
                            if (r.url) await navigator.clipboard?.writeText(r.url);
                            toast.success("Link copied");
                          }}
                          onAddToPlan={(r) => {
                            addResourceToTodayPlan(userId, r);
                            toast.success("Added to study plan");
                          }}
                          onAddToCollection={() => navigate({ to: "/resources" })}
                          onReport={() => toast.info("Thanks, feedback recorded")}
                        />
                      </div>
                    ))}
                  </div>
                </section>
              </AppErrorBoundary>
            );
          }

          return null;
        })}

      {/* Confirm Enroll Sheet/Dialog */}
      <Dialog
        open={Boolean(confirmEnrollCourse)}
        onOpenChange={(o) => !o && setConfirmEnrollCourse(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{confirmEnrollCourse?.title}</DialogTitle>
            <DialogDescription>
              {confirmEnrollCourse?.time} · {confirmEnrollCourse?.difficulty} ·{" "}
              {confirmEnrollCourse?.subject}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 text-xs">
            {confirmEnrollCourse?.reason && (
              <p className="rounded-xl border border-primary/25 bg-primary/8 px-3 py-2 text-text">
                {confirmEnrollCourse.reason}
              </p>
            )}
            <div className="space-y-1.5">
              <p className="font-bold text-text">What you will learn</p>
              {enrollModules.length === 0 ? (
                <p className="text-text-muted">
                  Structured video walkthroughs and guided practice for {confirmEnrollCourse?.subject}.
                </p>
              ) : (
                <ul className="space-y-1 text-text-muted">
                  {enrollModules.slice(0, 4).map((m) => (
                    <li key={m.title} className="flex items-start gap-2">
                      <CheckCircleFill className="h-3.5 w-3.5 text-success shrink-0 mt-0.5" />
                      <span>{m.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmEnrollCourse(null)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              disabled={enrolling}
              onClick={() => void handleConfirmEnroll()}
              className="rounded-xl font-bold gap-1.5"
            >
              <PlusLg className="h-3.5 w-3.5" />
              <span>{enrolling ? "Adding..." : "Add to my plan"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Customize Sections Dialog (Drag + Keyboard Arrows) */}
      <Dialog open={customizeOpen} onOpenChange={setCustomizeOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Customize dashboard</DialogTitle>
            <DialogDescription>
              Show, hide, or reorder sections. Drag rows or use arrows; changes save automatically.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2 py-1">
            {layout.map((sec, idx) => (
              <div
                key={sec.id}
                draggable
                onDragStart={() => setDraggedSectionId(sec.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (!draggedSectionId || draggedSectionId === sec.id) return;
                  const fromIdx = layout.findIndex((s) => s.id === draggedSectionId);
                  const toIdx = layout.findIndex((s) => s.id === sec.id);
                  if (fromIdx === -1 || toIdx === -1) return;
                  const next = [...layout];
                  const [moved] = next.splice(fromIdx, 1);
                  next.splice(toIdx, 0, moved);
                  setLayout(next);
                  saveDashboardLayout(userId, next);
                  setDraggedSectionId(null);
                }}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/40 px-3 py-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <GripVertical className="h-4 w-4 text-text-muted shrink-0 cursor-grab" aria-hidden="true" />
                  <span className="text-xs font-semibold text-text truncate">{sec.label}</span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    aria-label={`Move ${sec.label} up`}
                    onClick={() => handleMoveSection(sec.id, -1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:text-text disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === layout.length - 1}
                    aria-label={`Move ${sec.label} down`}
                    onClick={() => handleMoveSection(sec.id, 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:text-text disabled:opacity-40 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <Switch
                    checked={sec.visible}
                    aria-label={`Toggle ${sec.label}`}
                    onCheckedChange={(v) => handleToggleSectionVisible(sec.id, v)}
                  />
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setLayout(DEFAULT_DASHBOARD_LAYOUT);
                saveDashboardLayout(userId, DEFAULT_DASHBOARD_LAYOUT);
              }}
              className="rounded-xl text-xs"
            >
              Reset default
            </Button>
            <Button onClick={() => setCustomizeOpen(false)} className="rounded-xl">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
