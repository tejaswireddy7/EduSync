import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "@tanstack/react-router";
import {
  Calendar3,
  ChevronRight,
  Kanban,
  ListUl,
  QuestionCircleFill,
  Search,
  Sliders,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { StaggerItem, StaggerList } from "@/components/motion";
import { AssessmentCard, AssessmentCardSkeleton } from "./AssessmentCard";
import {
  ExtensionRequestModal,
  MistakesFlashcardModal,
  ReminderModal,
  ShareResultCardModal,
} from "./AssessmentExtraModals";
import {
  AssessmentFlowModal,
  FlowStage,
} from "./AssessmentFlowModal";
import {
  AssessmentClientExt,
  AssessmentQuestion,
  EnrichedAssessment,
  getTopicMasteryMap,
  loadAssessmentExt,
  normalizeAssessment,
  RawAssessment,
  saveAssessmentExt,
} from "./AssessmentTypes";
import {
  AssessmentBoardView,
  AssessmentCalendarView,
  AssessmentEngagementSection,
  AssessmentSummaryStrip,
  UpNextHero,
} from "./AssessmentViews";

type FilterTab = "all" | "todo" | "late" | "submitted";
type ViewMode = "list" | "board" | "calendar";
type SortBy = "deadline" | "xp" | "difficulty" | "newest";

export interface AssessmentsHubWebProps {
  rawItems: RawAssessment[];
  loading: boolean;
  userId?: string | null;
  userName: string;
  userXp: number;
  userLevel: number;
  userStreak: number;
  focusDomain: string;
  onUpdateAssessment: (id: string, patch: Partial<RawAssessment>) => Promise<void>;
  onRefresh: () => Promise<void>;
  onFlowOpenChange?: (open: boolean) => void;
}

const FALLBACK_WARMUP_QUESTIONS: AssessmentQuestion[] = [
  {
    question: "Which state update pattern prevents stale closures in React?",
    options: [
      "Mutating the state variable before calling setState",
      "Passing an updater callback: setState(prev => prev + 1)",
      "Calling setState inside a synchronous loop",
      "Reading state directly from window globals",
    ],
    correctAnswer: 1,
    explanation:
      "Functional state updates always receive the latest committed state even across batched updates.",
    topic: "React Fundamentals",
  },
  {
    question: "What does HTTP status code 429 indicate when calling an API?",
    options: [
      "Unauthorized credentials",
      "Resource permanently moved",
      "Too many requests (rate limited)",
      "Malformed JSON payload",
    ],
    correctAnswer: 2,
    explanation:
      "Status 429 means the client exceeded the endpoint rate limit; clients should back off and retry.",
    topic: "Web & APIs",
  },
  {
    question: "In TypeScript, what is the primary benefit of a discriminated union?",
    options: [
      "Automatic runtime network serialization",
      "Exhaustive type narrowing via a shared literal tag",
      "Skipping strict null checks inside switch blocks",
      "Removing the need for interfaces in React props",
    ],
    correctAnswer: 1,
    explanation:
      "A common literal field lets TypeScript narrow every branch cleanly and catch missing cases at compile time.",
    topic: "TypeScript",
  },
  {
    question: "Which CSS layout property ensures flex/grid children do not overflow horizontally?",
    options: [
      "min-width: 0 on the flex/grid child",
      "position: sticky on the parent wrapper",
      "z-index: 10 on sibling cards",
      "display: inline-block on text labels",
    ],
    correctAnswer: 0,
    explanation:
      "Flex and grid items default to min-width: auto; setting min-width: 0 lets text truncate instead of overflowing.",
    topic: "Responsive UI",
  },
  {
    question: "Why use semantic landmarks and :focus-visible styling in interactive quizzes?",
    options: [
      "Only to change dark-mode background colors",
      "To give keyboard and screen-reader users clear navigation without cluttering mouse clicks",
      "To disable tab order on buttons",
      "To increase bundle size",
    ],
    correctAnswer: 1,
    explanation:
      ":focus-visible shows high-contrast focus outlines during keyboard navigation while keeping mouse taps clean.",
    topic: "Accessibility",
  },
];

export function AssessmentsHubWeb({
  rawItems,
  loading,
  userId,
  userName,
  userXp,
  userLevel,
  userStreak,
  focusDomain,
  onUpdateAssessment,
  onRefresh,
  onFlowOpenChange,
}: AssessmentsHubWebProps) {
  const navigate = useNavigate();
  const { prefersReducedMotion } = usePreferences();

  const [ext, setExt] = useState<AssessmentClientExt>(() => loadAssessmentExt(userId));
  useEffect(() => {
    setExt(loadAssessmentExt(userId));
  }, [userId]);

  const updateExt = (updater: (prev: AssessmentClientExt) => AssessmentClientExt) => {
    setExt((prev) => {
      const next = updater(prev);
      saveAssessmentExt(userId, next);
      return next;
    });
  };

  // Enrich raw backend items with normalized metadata (honest values, years on dates)
  const assessments = useMemo(() => rawItems.map(normalizeAssessment), [rawItems]);
  const masteryMap = useMemo(() => getTopicMasteryMap(assessments), [assessments]);

  // Filter / Search / Sort state
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("deadline");
  const [selectedTopic, setSelectedTopic] = useState<string>("all");

  // Modal & Flow state
  const [flowState, setFlowState] = useState<{
    assessment: EnrichedAssessment | null;
    open: boolean;
    stage: FlowStage;
    practiceMode: boolean;
    isQuickPractice: boolean;
  }>({
    assessment: null,
    open: false,
    stage: "lobby",
    practiceMode: false,
    isQuickPractice: false,
  });

  useEffect(() => {
    onFlowOpenChange?.(flowState.open);
    return () => {
      if (flowState.open) {
        onFlowOpenChange?.(false);
      }
    };
  }, [flowState.open, onFlowOpenChange]);

  const [extensionModalTarget, setExtensionModalTarget] = useState<EnrichedAssessment | null>(null);
  const [reminderModalTarget, setReminderModalTarget] = useState<EnrichedAssessment | null>(null);
  const [mistakesTarget, setMistakesTarget] = useState<{
    assessment: EnrichedAssessment;
    answers: Record<number, number>;
  } | null>(null);
  const [shareTarget, setShareTarget] = useState<{
    assessment: EnrichedAssessment;
    scorePct: number;
  } | null>(null);

  // Pick single highest-priority "Up next" assessment
  const featuredAssessment = useMemo(() => {
    const pending = assessments.filter((a) => a.status !== "submitted");
    if (pending.length === 0) return null;
    const sorted = [...pending].sort((a, b) => {
      // In-progress first, then nearest upcoming deadline, then catch-up late items
      if (a.progress > 0 && b.progress === 0) return -1;
      if (b.progress > 0 && a.progress === 0) return 1;
      const ta = a.dueDateObj?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const tb = b.dueDateObj?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });
    return sorted[0] || null;
  }, [assessments]);

  const pendingCount = useMemo(
    () => assessments.filter((a) => a.status !== "submitted").length,
    [assessments],
  );

  // Topic list from real assessments
  const topics = useMemo(
    () => Array.from(new Set(assessments.map((a) => a.subject).filter(Boolean))),
    [assessments],
  );

  // Counts per tab
  const counts = useMemo(
    () => ({
      all: assessments.length,
      todo: assessments.filter((a) => a.status !== "submitted" && !a.isLate).length,
      late: assessments.filter((a) => a.isLate).length,
      submitted: assessments.filter((a) => a.status === "submitted").length,
    }),
    [assessments],
  );

  // Filtered + sorted items for List view
  const filteredAssessments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = assessments.filter((a) => {
      if (activeTab === "todo" && (a.status === "submitted" || a.isLate)) return false;
      if (activeTab === "late" && !a.isLate) return false;
      if (activeTab === "submitted" && a.status !== "submitted") return false;
      if (selectedTopic !== "all" && a.subject !== selectedTopic) return false;
      if (q) {
        const hay = `${a.title} ${a.subject} ${a.type} ${a.skills.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const diffWeight: Record<string, number> = { Beginner: 1, Intermediate: 2, Advanced: 3 };
    return [...list].sort((a, b) => {
      if (sortBy === "xp") return (b.recoverableXp ?? 0) - (a.recoverableXp ?? 0);
      if (sortBy === "difficulty") return (diffWeight[b.difficulty] ?? 0) - (diffWeight[a.difficulty] ?? 0);
      if (sortBy === "newest") return b.id.localeCompare(a.id);
      const ta = a.dueDateObj?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const tb = b.dueDateObj?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return ta - tb;
    });
  }, [assessments, activeTab, selectedTopic, searchQuery, sortBy]);

  // Launch synthetic 5-min quick practice (built from real assessment questions first, then warmup bank)
  const launchQuickPractice = (topicFilter?: string[]) => {
    const collectedQuestions: AssessmentQuestion[] = [];
    for (const a of assessments) {
      if (
        topicFilter &&
        topicFilter.length > 0 &&
        !topicFilter.includes(a.subject)
      ) {
        continue;
      }
      for (const q of a.questions) {
        collectedQuestions.push({ ...q, topic: q.topic || a.subject });
      }
    }
    const questions =
      collectedQuestions.length >= 3
        ? collectedQuestions.slice(0, 5)
        : [...collectedQuestions, ...FALLBACK_WARMUP_QUESTIONS].slice(0, 5);

    const quickSubject =
      topicFilter && topicFilter.length > 0 ? topicFilter.join(", ") : focusDomain;

    const synthetic = normalizeAssessment({
      id: "quick-practice-warmup",
      title: `5-Minute Quick Quiz (${quickSubject})`,
      type: "Quiz",
      subject: quickSubject,
      difficulty: "Intermediate",
      deadline: new Date().toISOString(),
      due_date: new Date().toISOString(),
      skills: topicFilter && topicFilter.length > 0 ? topicFilter : [focusDomain],
      progress: 0,
      status: "open",
      questions,
      estimatedMinutes: 5,
      xpReward: 0,
    });

    const todayStr = new Date().toISOString().slice(0, 10);
    updateExt((prev) => ({ ...prev, dailyQuickQuizDate: todayStr }));

    setFlowState({
      assessment: synthetic,
      open: true,
      stage: "quiz",
      practiceMode: true,
      isQuickPractice: true,
    });
  };

  const openLobby = (a: EnrichedAssessment, practice = false) => {
    setFlowState({
      assessment: a,
      open: true,
      stage: "lobby",
      practiceMode: practice,
      isQuickPractice: false,
    });
  };

  const openResults = (a: EnrichedAssessment) => {
    setFlowState({
      assessment: a,
      open: true,
      stage: "results",
      practiceMode: false,
      isQuickPractice: false,
    });
  };

  const openMistakes = (a: EnrichedAssessment, explicitAnswers?: Record<number, number>) => {
    const map =
      explicitAnswers ||
      (a.responses?.selectedAnswers && typeof a.responses.selectedAnswers === "object"
        ? a.responses.selectedAnswers
        : typeof a.responses === "object" && a.responses && !Array.isArray(a.responses)
          ? a.responses
          : {});
    setMistakesTarget({ assessment: a, answers: map });
  };

  const tabs: Array<{ id: FilterTab; label: string; count: number }> = [
    { id: "all", label: "All", count: counts.all },
    { id: "todo", label: "To do", count: counts.todo },
    { id: "late", label: "Catch up", count: counts.late },
    { id: "submitted", label: "Submitted", count: counts.submitted },
  ];

  const todayKey = new Date().toISOString().slice(0, 10);
  const dailyDoneToday = ext.dailyQuickQuizDate === todayKey;

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6 pb-28">
      {/* STEP 1: Page Header with Breadcrumb (No duplicate streak chip) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <nav aria-label="Breadcrumb" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-text-muted">
            <button
              type="button"
              onClick={() => navigate({ to: "/" })}
              className="hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1 cursor-pointer"
            >
              Home
            </button>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span className="text-text font-semibold">Assessments</span>
          </nav>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-text">
            Assessments
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Build confidence step-by-step, track topic mastery, and earn verified career credentials.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => launchQuickPractice()}
            className="rounded-xl min-h-[40px]"
          >
            5-min Quick Quiz
          </Button>
        </div>
      </div>

      {/* UP NEXT HERO */}
      {loading ? (
        <div className="h-44 w-full animate-pulse rounded-[22px] border border-border bg-surface-2/60" />
      ) : (
        <UpNextHero
          featured={featuredAssessment}
          pendingCount={pendingCount}
          onStart={(a) => openLobby(a, false)}
          onPracticeFirst={(a) => openLobby(a, true)}
          onQuickPractice={() => launchQuickPractice()}
        />
      )}

      {/* STEP 2: SUMMARY STRIP */}
      {!loading && (
        <AssessmentSummaryStrip
          assessments={assessments}
          activeFilter={activeTab}
          onSelectFilter={(f) => setActiveTab(f)}
          onPracticeTopics={(tps) => launchQuickPractice(tps)}
        />
      )}

      {/* STEP 3: TOOLBAR (Segmented Tabs, Search, Topic Chips, Sort, List/Board/Calendar Toggle) */}
      <section aria-label="Assessment filters and views" className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Segmented Tabs with sliding indicator */}
          <div
            role="tablist"
            aria-label="Filter assessments by status"
            className="inline-flex w-full sm:w-auto overflow-x-auto rounded-2xl border border-border bg-surface-2/70 p-1 gap-1"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "relative flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer min-h-[38px]",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive ? "text-text" : "text-text-muted hover:text-text",
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId={prefersReducedMotion ? undefined : "assessments-status-pill"}
                      transition={SPRING_TOKENS.snappy}
                      className="absolute inset-0 rounded-xl bg-surface shadow-xs border border-border"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  <span
                    className={cn(
                      "relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums",
                      tab.id === "late" && tab.count > 0
                        ? "bg-warning/15 text-warning"
                        : "bg-surface-2 text-text-muted",
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Controls: Search, Sort, View Toggle */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] sm:w-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted"
                aria-hidden="true"
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or skill..."
                aria-label="Search assessments"
                className="h-10 pl-8 rounded-xl text-xs"
              />
            </div>

            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortBy)}>
              <SelectTrigger className="w-[155px] h-10 rounded-xl text-xs" aria-label="Sort assessments">
                <Sliders className="h-3.5 w-3.5 text-text-muted mr-1.5" aria-hidden="true" />
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="deadline">Deadline (soonest)</SelectItem>
                <SelectItem value="xp">XP reward</SelectItem>
                <SelectItem value="difficulty">Difficulty</SelectItem>
                <SelectItem value="newest">Newest</SelectItem>
              </SelectContent>
            </Select>

            <div
              className="inline-flex rounded-xl border border-border bg-surface-2/60 p-1"
              role="group"
              aria-label="Layout view mode"
            >
              {(
                [
                  { id: "list", label: "List", icon: ListUl },
                  { id: "board", label: "Board", icon: Kanban },
                  { id: "calendar", label: "Calendar", icon: Calendar3 },
                ] as const
              ).map((v) => {
                const Icon = v.icon;
                const active = viewMode === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setViewMode(v.id)}
                    aria-label={`${v.label} view`}
                    aria-pressed={active}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer min-h-[32px]",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "bg-surface text-text shadow-xs border border-border"
                        : "text-text-muted hover:text-text",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">{v.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Topic Filter Chips */}
        {topics.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedTopic("all")}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer min-h-[32px]",
                selectedTopic === "all"
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-surface text-text-muted hover:text-text",
              )}
            >
              All topics
            </button>
            {topics.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setSelectedTopic(topic === selectedTopic ? "all" : topic)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer min-h-[32px]",
                  selectedTopic === topic
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-surface text-text-muted hover:text-text",
                )}
              >
                {topic}
              </button>
            ))}
          </div>
        )}

        {/* Screen-reader live result announcement */}
        <p className="sr-only" aria-live="polite">
          Showing {filteredAssessments.length} assessments.
        </p>

        {/* VIEWS */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <AssessmentCardSkeleton key={i} />
            ))}
          </div>
        ) : filteredAssessments.length === 0 ? (
          <EmptyState
            icon={<QuestionCircleFill className="h-6 w-6" />}
            title={
              assessments.length === 0
                ? "No assessments assigned yet"
                : "No assessments match these filters"
            }
            description={
              assessments.length === 0
                ? "Start a 5-minute quick quiz or check back once your track milestones unlock."
                : "Try clearing your search query or switching back to the All tab."
            }
            primaryAction={
              assessments.length === 0
                ? { label: "Refresh list", onClick: () => void onRefresh() }
                : {
                    label: "Clear filters",
                    onClick: () => {
                      setActiveTab("all");
                      setSelectedTopic("all");
                      setSearchQuery("");
                    },
                  }
            }
            secondaryAction={{
              label: "5-min Quick Practice",
              onClick: () => launchQuickPractice(),
              variant: "outline",
            }}
          />
        ) : viewMode === "list" ? (
          <StaggerList className="space-y-3">
            {filteredAssessments.map((item) => (
              <StaggerItem key={item.id}>
                <AssessmentCard
                  assessment={item}
                  masteryTier={masteryMap[item.subject]?.tier || "None"}
                  reminderLabel={ext.reminders[item.id]?.label}
                  extensionRequested={Boolean(ext.extensionRequests[item.id])}
                  onOpenLobby={(a, p) => openLobby(a, Boolean(p))}
                  onReviewResults={(a) => openResults(a)}
                  onReviewMistakes={(a) => openMistakes(a)}
                  onRequestExtension={(a) => setExtensionModalTarget(a)}
                  onRemindMe={(a) => setReminderModalTarget(a)}
                />
              </StaggerItem>
            ))}
          </StaggerList>
        ) : viewMode === "board" ? (
          <AssessmentBoardView
            assessments={filteredAssessments}
            plannedLaterIds={ext.plannedLaterIds}
            masteryMap={masteryMap}
            onTogglePlanLater={(id, planLater) => {
              updateExt((prev) => ({
                ...prev,
                plannedLaterIds: planLater
                  ? Array.from(new Set([...prev.plannedLaterIds, id]))
                  : prev.plannedLaterIds.filter((x) => x !== id),
              }));
              toast.success(
                planLater ? "Moved to Plan for later" : "Moved back to To do",
              );
            }}
            onOpenLobby={(a) => openLobby(a, false)}
            onReviewResults={(a) => openResults(a)}
          />
        ) : (
          <AssessmentCalendarView
            assessments={filteredAssessments}
            onOpenLobby={(a) => openLobby(a, false)}
            onReviewResults={(a) => openResults(a)}
          />
        )}
      </section>

      {/* STEP 8: EXTRA ENGAGEMENT SECTION */}
      {!loading && (
        <section aria-label="Daily practice and cohort challenges" className="pt-2">
          <AssessmentEngagementSection
            userName={userName}
            userStreak={userStreak}
            userSubmittedCount={counts.submitted}
            leaderboardOptIn={ext.leaderboardOptIn}
            weeklyChallengeJoined={ext.weeklyChallengeJoined}
            dailyDoneToday={dailyDoneToday}
            onStartDailyQuickQuiz={() => launchQuickPractice()}
            onJoinWeeklyChallenge={() => {
              updateExt((prev) => ({
                ...prev,
                weeklyChallengeJoined: !prev.weeklyChallengeJoined,
              }));
              toast.success(
                ext.weeklyChallengeJoined
                  ? "Left Weekly Challenge"
                  : "Joined Weekly Challenge — 1.5x XP active!",
              );
            }}
            onToggleLeaderboard={(enabled) => {
              updateExt((prev) => ({ ...prev, leaderboardOptIn: enabled }));
              toast.success(
                enabled
                  ? "Peer Streak Circle enabled"
                  : "Peer Streak Circle hidden",
              );
            }}
          />
        </section>
      )}

      {/* FULL-SCREEN LOBBY / QUIZ / RESULTS FLOW */}
      <AssessmentFlowModal
        assessment={flowState.assessment}
        open={flowState.open}
        initialStage={flowState.stage}
        initialPracticeMode={flowState.practiceMode}
        isQuickPractice={flowState.isQuickPractice}
        allAssessments={assessments}
        accessibilityTimerMode={ext.accessibilityTimerMode}
        onAccessibilityTimerModeChange={(mode) =>
          updateExt((prev) => ({ ...prev, accessibilityTimerMode: mode }))
        }
        userId={userId}
        userName={userName}
        userXp={userXp}
        userLevel={userLevel}
        onClose={() => setFlowState((s) => ({ ...s, open: false }))}
        onSaveProgress={(id, patch) => {
          void onUpdateAssessment(id, patch as Partial<RawAssessment>);
        }}
        onSubmitSuccess={async (id, patch) => {
          await onUpdateAssessment(id, patch as Partial<RawAssessment>);
        }}
        onOpenNextAssessment={(next) => openLobby(next, false)}
        onOpenMistakes={(a, answers) => openMistakes(a, answers)}
        onOpenShare={(a, pct) => setShareTarget({ assessment: a, scorePct: pct })}
      />

      {/* EXTENSION REQUEST MODAL */}
      <ExtensionRequestModal
        assessment={extensionModalTarget}
        open={extensionModalTarget !== null}
        onOpenChange={(o) => !o && setExtensionModalTarget(null)}
        onSubmit={(id, reason, newDate) => {
          updateExt((prev) => ({
            ...prev,
            extensionRequests: {
              ...prev.extensionRequests,
              [id]: { requestedAt: Date.now(), reason, newDate },
            },
          }));
          toast.success("Extension request sent to your mentor", {
            description: `Requested target: ${newDate}`,
          });
        }}
      />

      {/* REMINDER MODAL (with Undo toast) */}
      <ReminderModal
        assessment={reminderModalTarget}
        open={reminderModalTarget !== null}
        onOpenChange={(o) => !o && setReminderModalTarget(null)}
        onSaveReminder={(item, remindAt, label) => {
          const prevCopy = ext.reminders[item.id];
          updateExt((prev) => ({
            ...prev,
            reminders: { ...prev.reminders, [item.id]: { remindAt, label } },
          }));
          toast.success(`Reminder set: ${label}`, {
            action: {
              label: "Undo",
              onClick: () => {
                updateExt((prev) => {
                  const nextRem = { ...prev.reminders };
                  if (prevCopy) nextRem[item.id] = prevCopy;
                  else delete nextRem[item.id];
                  return { ...prev, reminders: nextRem };
                });
              },
            },
          });
        }}
      />

      {/* FLASHCARD MISTAKES REVIEWER */}
      {mistakesTarget && (
        <MistakesFlashcardModal
          open={true}
          onOpenChange={(o) => !o && setMistakesTarget(null)}
          questions={mistakesTarget.assessment.questions}
          selectedAnswers={mistakesTarget.answers}
          topic={mistakesTarget.assessment.subject}
        />
      )}

      {/* SHARE RESULT CARD MODAL */}
      {shareTarget && (
        <ShareResultCardModal
          open={true}
          onOpenChange={(o) => !o && setShareTarget(null)}
          assessment={shareTarget.assessment}
          userName={userName}
          scorePct={shareTarget.scorePct}
        />
      )}
    </div>
  );
}
