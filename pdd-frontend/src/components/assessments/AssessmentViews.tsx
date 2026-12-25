import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AwardFill,
  Calendar3,
  CheckCircleFill,
  ChevronLeft,
  ChevronRight,
  Clock,
  Fire,
  Kanban,
  LightningChargeFill,
  PeopleFill,
  PlayFill,
  ShieldCheck,
  Stars,
  Stopwatch,
  ThreeDotsVertical,
  TrophyFill,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProgressRing } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { AnimatedNumber, StaggerItem, StaggerList } from "@/components/motion";
import {
  AssessmentTypeIcon,
  DifficultyDots,
  MasteryBadge,
} from "./AssessmentCard";
import {
  EnrichedAssessment,
  MasteryTier,
} from "./AssessmentTypes";

// ============================================================================
// 1. "UP NEXT" HERO CARD (Step 1)
// ============================================================================
export function UpNextHero({
  featured,
  pendingCount,
  onStart,
  onPracticeFirst,
  onQuickPractice,
}: {
  featured: EnrichedAssessment | null;
  pendingCount: number;
  onStart: (a: EnrichedAssessment) => void;
  onPracticeFirst: (a: EnrichedAssessment) => void;
  onQuickPractice: () => void;
}) {
  const { prefersReducedMotion } = usePreferences();

  if (!featured) {
    return (
      <div
        className="relative overflow-hidden rounded-[22px] border border-success/30 p-6 sm:p-8 shadow-sm"
        style={{
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--success) 14%, var(--surface)), color-mix(in srgb, var(--primary) 10%, var(--surface)))",
        }}
      >
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-success/15 text-success border border-success/30">
              <CheckCircleFill className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <Badge variant="success" size="sm">
                All Caught Up
              </Badge>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-text">
                Every scheduled assessment is complete
              </h2>
              <p className="max-w-xl text-sm text-text-muted">
                Keep your momentum sharp with a 5-minute adaptive practice quiz or explore curated study guides.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button onClick={onQuickPractice} className="rounded-xl gap-2 min-h-[44px]">
              <Stars className="h-4 w-4" aria-hidden="true" />
              <span>5-min Quick Practice</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative overflow-hidden rounded-[22px] border border-primary/25 p-6 sm:p-7 shadow-sm"
      style={{
        background:
          "linear-gradient(135deg, color-mix(in srgb, var(--primary) 15%, var(--surface)), color-mix(in srgb, var(--accent) 10%, var(--surface)) 60%, var(--surface))",
      }}
    >
      {/* Subtle geometric pattern from theme tokens */}
      <svg
        className="pointer-events-none absolute right-0 top-0 h-full w-64 opacity-[0.07] text-primary"
        viewBox="0 0 200 200"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="150" cy="40" r="80" stroke="currentColor" strokeWidth="1.5" strokeDasharray="6 6" />
        <circle cx="150" cy="40" r="48" stroke="currentColor" strokeWidth="1.5" />
      </svg>

      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={featured.isLate ? "warning" : "default"} size="sm">
              {featured.isLate ? "Priority Catch-Up" : "Up Next"}
            </Badge>
            <Badge variant="outline" size="sm">
              {featured.subject}
            </Badge>
            <span className="text-xs font-medium text-text-muted">
              <DifficultyDots difficulty={featured.difficulty} />
            </span>
            {pendingCount > 1 && (
              <span className="text-xs text-text-muted">
                • {pendingCount} pending overall
              </span>
            )}
          </div>

          <div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-text">
              {featured.title}
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              {featured.isLate
                ? "Catch up at your own pace — late submissions still earn 50% XP and boost your Career Fit Score."
                : "Your highest-impact next step based on upcoming deadline and skill readiness."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-text-muted">
            {featured.questionCount !== null && (
              <span>{featured.questionCount} questions</span>
            )}
            {featured.estimatedMinutes !== null && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {featured.estimatedMinutes} min
              </span>
            )}
            <span
              className={cn(
                "inline-flex items-center gap-1",
                featured.isLate ? "text-warning" : "text-text-muted",
              )}
            >
              <Calendar3 className="h-3.5 w-3.5" aria-hidden="true" />
              {featured.formattedDueDate}
              {featured.relativeDueLabel ? ` (${featured.relativeDueLabel})` : ""}
            </span>
            {featured.recoverableXp !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-0.5 text-primary">
                <LightningChargeFill className="h-3 w-3" aria-hidden="true" />
                +{featured.recoverableXp.toLocaleString()} XP
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Button
            variant="outline"
            onClick={() => onPracticeFirst(featured)}
            className="rounded-xl min-h-[44px]"
          >
            Practice first
          </Button>
          <motion.div
            animate={
              prefersReducedMotion
                ? undefined
                : { scale: [1, 1.025, 1] }
            }
            transition={
              prefersReducedMotion
                ? undefined
                : { duration: 2.6, repeat: Infinity, ease: "easeInOut" }
            }
          >
            <Button
              size="lg"
              onClick={() => onStart(featured)}
              className="rounded-xl gap-2 min-h-[44px] shadow-md"
            >
              <PlayFill className="h-4 w-4" aria-hidden="true" />
              <span>{featured.progress > 0 ? "Continue now" : "Start now"}</span>
            </Button>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. SUMMARY STRIP + WEEKLY GOAL + SKILL GAPS (Step 2)
// ============================================================================
export function AssessmentSummaryStrip({
  assessments,
  activeFilter,
  onSelectFilter,
  onPracticeTopics,
}: {
  assessments: EnrichedAssessment[];
  activeFilter: "all" | "todo" | "late" | "submitted";
  onSelectFilter: (f: "all" | "todo" | "late" | "submitted") => void;
  onPracticeTopics: (topics: string[]) => void;
}) {
  const openCount = assessments.filter((a) => a.status !== "submitted").length;
  const dueThisWeek = assessments.filter((a) => a.isDueThisWeek).length;
  const graded = assessments.filter((a) => a.status === "submitted" && a.realScore);
  const avgScore =
    graded.length > 0
      ? Math.round(graded.reduce((s, a) => s + (a.realScore?.pct ?? 0), 0) / graded.length)
      : null;
  const xpAvailable = assessments
    .filter((a) => a.status !== "submitted")
    .reduce((s, a) => s + (a.recoverableXp ?? 0), 0);

  // Weekly goal: count submitted items (capped cleanly at target for progress)
  const weeklyTarget = 3;
  const submittedCount = assessments.filter((a) => a.status === "submitted").length;
  const weeklyDone = Math.min(submittedCount, weeklyTarget);
  const weeklyPct = Math.round((weeklyDone / weeklyTarget) * 100);

  // Skill gaps: 2 lowest-scoring submitted topics, or top pending subjects
  const gapInfo = useMemo(() => {
    const bySubject: Record<string, number[]> = {};
    for (const a of graded) {
      if (!bySubject[a.subject]) bySubject[a.subject] = [];
      bySubject[a.subject].push(a.realScore!.pct);
    }
    const ranked = Object.entries(bySubject)
      .map(([topic, scores]) => ({
        topic,
        avg: Math.round(scores.reduce((s, n) => s + n, 0) / scores.length),
      }))
      .sort((a, b) => a.avg - b.avg);

    if (ranked.length > 0) {
      return {
        hasRealScores: true,
        items: ranked.slice(0, 2),
      };
    }

    const pendingSubjects = Array.from(
      new Set(assessments.filter((a) => a.status !== "submitted").map((a) => a.subject)),
    ).slice(0, 2);

    return {
      hasRealScores: false,
      items: pendingSubjects.map((topic) => ({ topic, avg: null as number | null })),
    };
  }, [assessments, graded]);

  const statTiles: Array<{
    key: "todo" | "all" | "submitted";
    filterVal: "todo" | "all" | "submitted";
    label: string;
    value: number | null;
    suffix?: string;
    subtext: string;
    accentVar: string;
  }> = [
    {
      key: "todo",
      filterVal: "todo",
      label: "Open",
      value: openCount,
      subtext: openCount === 0 ? "No pending tasks" : "Ready to start",
      accentVar: "var(--primary)",
    },
    {
      key: "all",
      filterVal: "all",
      label: "Due this week",
      value: dueThisWeek,
      subtext: dueThisWeek === 0 ? "Clear this week" : "Upcoming 7 days",
      accentVar: "var(--warning)",
    },
    {
      key: "submitted",
      filterVal: "submitted",
      label: "Average score",
      value: avgScore,
      suffix: "%",
      subtext: graded.length > 0 ? `Across ${graded.length} graded` : "Complete 1 quiz to score",
      accentVar: "var(--success)",
    },
    {
      key: "todo",
      filterVal: "todo",
      label: "XP available",
      value: xpAvailable,
      subtext: "Recoverable XP waiting",
      accentVar: "var(--accent)",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* 4 Compact Stat Tiles */}
      <StaggerList className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:col-span-7">
        {statTiles.map((tile) => {
          const isSelected = activeFilter === tile.filterVal && tile.label !== "XP available";
          return (
            <StaggerItem key={tile.label}>
              <button
                type="button"
                onClick={() => onSelectFilter(tile.filterVal)}
                className={cn(
                  "flex h-full w-full flex-col justify-between rounded-[18px] border bg-surface p-4 text-left transition-all cursor-pointer min-h-[104px]",
                  "hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected ? "border-primary/50 ring-1 ring-primary/20" : "border-border",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                    {tile.label}
                  </span>
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: tile.accentVar }}
                    aria-hidden="true"
                  />
                </div>
                <div className="my-1 font-display text-2xl font-extrabold text-text tabular-nums">
                  {tile.value === null ? (
                    <span className="text-text-muted">—</span>
                  ) : (
                    <>
                      <AnimatedNumber value={tile.value} />
                      {tile.suffix || ""}
                    </>
                  )}
                </div>
                <span className="text-[11px] text-text-muted line-clamp-1">
                  {tile.subtext}
                </span>
              </button>
            </StaggerItem>
          );
        })}
      </StaggerList>

      {/* Weekly Goal Ring + Skill Gaps */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:col-span-5">
        <div className="flex items-center gap-4 rounded-[18px] border border-border bg-surface p-4">
          <ProgressRing
            value={weeklyPct}
            size={64}
            strokeWidth={6}
            label={`${weeklyDone}/${weeklyTarget}`}
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5">
              <Fire className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                Weekly Goal
              </span>
            </div>
            <p className="font-display text-sm font-bold text-text">
              {weeklyDone} of {weeklyTarget} assessments this week
            </p>
            <p className="text-xs text-text-muted">
              {weeklyDone >= weeklyTarget
                ? "Weekly streak shield unlocked!"
                : "Finish 1 more to protect your study streak."}
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-2.5 rounded-[18px] border border-border bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
              {gapInfo.hasRealScores ? "Skill Gaps" : "Focus Topics"}
            </span>
            {gapInfo.items.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onPracticeTopics(gapInfo.items.map((i) => i.topic))}
                className="h-7 rounded-lg px-2.5 text-[11px]"
              >
                Practice these
              </Button>
            )}
          </div>
          {gapInfo.items.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {gapInfo.items.map((item) => (
                <Badge key={item.topic} variant="outline" size="sm">
                  {item.topic}
                  {item.avg !== null ? ` • ${item.avg}%` : ""}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-xs text-text-muted">
              No skill gaps detected yet — keep learning!
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. KANBAN BOARD VIEW (Step 3)
// ============================================================================
export function AssessmentBoardView({
  assessments,
  plannedLaterIds,
  masteryMap,
  onTogglePlanLater,
  onOpenLobby,
  onReviewResults,
}: {
  assessments: EnrichedAssessment[];
  plannedLaterIds: string[];
  masteryMap: Record<string, { tier: MasteryTier; avgPct: number; count: number }>;
  onTogglePlanLater: (id: string, planLater: boolean) => void;
  onOpenLobby: (a: EnrichedAssessment) => void;
  onReviewResults: (a: EnrichedAssessment) => void;
}) {
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);

  const columns = [
    {
      id: "todo",
      title: "To do",
      accent: "var(--primary)",
      items: assessments.filter(
        (a) =>
          a.status === "open" &&
          a.progress === 0 &&
          !plannedLaterIds.includes(a.id),
      ),
    },
    {
      id: "in-progress",
      title: "In progress",
      accent: "var(--warning)",
      items: assessments.filter(
        (a) =>
          (a.status === "in-progress" || (a.status === "open" && a.progress > 0)) &&
          !plannedLaterIds.includes(a.id),
      ),
    },
    {
      id: "later",
      title: "Plan for later",
      accent: "var(--accent)",
      items: assessments.filter(
        (a) => a.status !== "submitted" && plannedLaterIds.includes(a.id),
      ),
    },
    {
      id: "submitted",
      title: "Submitted",
      accent: "var(--success)",
      items: assessments.filter((a) => a.status === "submitted"),
    },
  ];

  const handleDrop = (colId: string, e: React.DragEvent) => {
    e.preventDefault();
    setDragOverCol(null);
    const id = e.dataTransfer.getData("text/assessment-id");
    if (!id) return;
    if (colId === "later") onTogglePlanLater(id, true);
    else if (colId === "todo" || colId === "in-progress") onTogglePlanLater(id, false);
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {columns.map((col) => {
        const canDropHere = col.id === "later" || col.id === "todo";
        return (
          <div
            key={col.id}
            onDragOver={(e) => {
              if (!canDropHere) return;
              e.preventDefault();
              setDragOverCol(col.id);
            }}
            onDragLeave={() => setDragOverCol(null)}
            onDrop={(e) => handleDrop(col.id, e)}
            className={cn(
              "flex flex-col rounded-[20px] border bg-surface-2/40 p-3.5 min-h-[260px] transition-colors",
              dragOverCol === col.id ? "border-primary bg-primary/5" : "border-border",
            )}
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: col.accent }}
                />
                <h3 className="font-display text-sm font-bold text-text">{col.title}</h3>
              </div>
              <Badge variant="subtle" size="sm">
                {col.items.length}
              </Badge>
            </div>

            <div className="flex-1 space-y-2.5">
              {col.items.length === 0 ? (
                <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-border text-xs text-text-muted px-4 text-center">
                  {col.id === "later"
                    ? "Drag an open item here or use the card menu to plan for later"
                    : "No items in this column"}
                </div>
              ) : (
                col.items.map((item) => {
                  const isSubmitted = item.status === "submitted";
                  const canMove = !isSubmitted;
                  return (
                    <div
                      key={item.id}
                      draggable={canMove}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/assessment-id", item.id);
                      }}
                      className={cn(
                        "rounded-2xl border border-border bg-surface p-3.5 shadow-sm transition-all",
                        canMove && "cursor-grab active:cursor-grabbing hover:border-primary/40",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <AssessmentTypeIcon type={item.type} className="h-3.5 w-3.5" />
                          </span>
                          <span className="truncate text-xs font-semibold text-text-muted">
                            {item.subject}
                          </span>
                        </div>
                        {canMove && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                aria-label={`Move ${item.title}`}
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                              >
                                <ThreeDotsVertical className="h-3.5 w-3.5" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {plannedLaterIds.includes(item.id) ? (
                                <DropdownMenuItem onClick={() => onTogglePlanLater(item.id, false)}>
                                  Move back to To do
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onClick={() => onTogglePlanLater(item.id, true)}>
                                  Plan for later
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>

                      <p className="mt-2 font-display text-sm font-bold text-text line-clamp-2">
                        {item.title}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-text-muted">
                        <span>{item.formattedDueDate}</span>
                        {masteryMap[item.subject]?.tier && (
                          <MasteryBadge tier={masteryMap[item.subject].tier} />
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        {isSubmitted && item.realScore ? (
                          <Badge variant="success" size="sm">
                            {item.realScore.pct}%
                          </Badge>
                        ) : item.recoverableXp !== null ? (
                          <Badge variant={item.isLate ? "warning" : "subtle"} size="sm">
                            +{item.recoverableXp} XP
                          </Badge>
                        ) : (
                          <span />
                        )}
                        <Button
                          size="sm"
                          variant={isSubmitted ? "outline" : "default"}
                          className="h-8 rounded-lg text-xs"
                          onClick={() =>
                            isSubmitted ? onReviewResults(item) : onOpenLobby(item)
                          }
                        >
                          {isSubmitted ? "Review" : item.progress > 0 ? "Continue" : "Start"}
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// 4. CALENDAR VIEW + DAY SHEET (Step 3)
// ============================================================================
export function AssessmentCalendarView({
  assessments,
  onOpenLobby,
  onReviewResults,
}: {
  assessments: EnrichedAssessment[];
  onOpenLobby: (a: EnrichedAssessment) => void;
  onReviewResults: (a: EnrichedAssessment) => void;
}) {
  const [cursorDate, setCursorDate] = useState(() => {
    const firstDated = assessments.find((a) => a.dueDateObj && !Number.isNaN(a.dueDateObj.getTime()));
    return firstDated?.dueDateObj
      ? new Date(firstDated.dueDateObj.getFullYear(), firstDated.dueDateObj.getMonth(), 1)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const itemsByDay = useMemo(() => {
    const map: Record<string, EnrichedAssessment[]> = {};
    for (const a of assessments) {
      if (!a.dueDateObj || Number.isNaN(a.dueDateObj.getTime())) continue;
      const key = `${a.dueDateObj.getFullYear()}-${a.dueDateObj.getMonth()}-${a.dueDateObj.getDate()}`;
      if (!map[key]) map[key] = [];
      map[key].push(a);
    }
    return map;
  }, [assessments]);

  const monthLabel = cursorDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const selectedItems = selectedDayKey ? itemsByDay[selectedDayKey] || [] : [];
  const selectedDayTitle = useMemo(() => {
    if (!selectedDayKey) return "";
    const [y, m, d] = selectedDayKey.split("-").map(Number);
    return new Date(y, m, d).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }, [selectedDayKey]);

  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

  const dayListContent = (
    <div className="space-y-3">
      {selectedItems.length === 0 ? (
        <p className="py-6 text-center text-sm text-text-muted">
          No assessments scheduled for this date.
        </p>
      ) : (
        selectedItems.map((item) => {
          const isSubmitted = item.status === "submitted";
          return (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-2/60 p-3.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={isSubmitted ? "success" : item.isLate ? "warning" : "default"}
                    size="sm"
                  >
                    {isSubmitted ? "Submitted" : item.isLate ? "Catch up" : "Open"}
                  </Badge>
                  <span className="text-xs text-text-muted truncate">{item.subject}</span>
                </div>
                <p className="mt-1 font-display text-sm font-bold text-text truncate">
                  {item.title}
                </p>
              </div>
              <Button
                size="sm"
                variant={isSubmitted ? "outline" : "default"}
                className="shrink-0 rounded-xl"
                onClick={() => {
                  setSelectedDayKey(null);
                  if (isSubmitted) onReviewResults(item);
                  else onOpenLobby(item);
                }}
              >
                {isSubmitted ? "Review" : "Open"}
              </Button>
            </div>
          );
        })
      )}
    </div>
  );

  return (
    <div className="rounded-[20px] border border-border bg-surface p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-base sm:text-lg font-bold text-text">
          {monthLabel}
        </h3>
        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            aria-label="Previous month"
            onClick={() => setCursorDate(new Date(year, month - 1, 1))}
            className="h-9 w-9 p-0 rounded-xl"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label="Next month"
            onClick={() => setCursorDate(new Date(year, month + 1, 1))}
            className="h-9 w-9 p-0 rounded-xl"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold uppercase tracking-wider text-text-muted">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="py-1.5">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: firstDayOfMonth }).map((_, idx) => (
          <div key={`empty-${idx}`} className="min-h-[64px] rounded-xl bg-surface-2/20" />
        ))}
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const key = `${year}-${month}-${day}`;
          const dayItems = itemsByDay[key] || [];
          const hasItems = dayItems.length > 0;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedDayKey(key)}
              aria-label={`${monthLabel} ${day}, ${dayItems.length} assessments`}
              className={cn(
                "flex min-h-[64px] flex-col items-start justify-between rounded-xl border p-2 text-left transition-colors cursor-pointer",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                hasItems
                  ? "border-primary/35 bg-primary/5 hover:border-primary"
                  : "border-border/60 bg-surface hover:bg-surface-2/60",
              )}
            >
              <span className="text-xs font-bold text-text tabular-nums">{day}</span>
              {hasItems && (
                <div className="flex flex-wrap gap-1">
                  {dayItems.slice(0, 4).map((it) => (
                    <span
                      key={it.id}
                      className={cn(
                        "h-2 w-2 rounded-full",
                        it.status === "submitted"
                          ? "bg-success"
                          : it.isLate
                            ? "bg-warning"
                            : "bg-primary",
                      )}
                      title={it.title}
                    />
                  ))}
                  {dayItems.length > 4 && (
                    <span className="text-[10px] font-bold text-primary">
                      +{dayItems.length - 4}
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {isMobile ? (
        <Drawer open={selectedDayKey !== null} onOpenChange={(o) => !o && setSelectedDayKey(null)}>
          <DrawerContent>
            <DrawerHeader>
              <DrawerTitle>{selectedDayTitle}</DrawerTitle>
              <DrawerDescription>Assessments due on this date</DrawerDescription>
            </DrawerHeader>
            <div className="px-4 pb-6">{dayListContent}</div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={selectedDayKey !== null} onOpenChange={(o) => !o && setSelectedDayKey(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{selectedDayTitle}</DialogTitle>
              <DialogDescription>Assessments due on this date</DialogDescription>
            </DialogHeader>
            {dayListContent}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// ============================================================================
// 5. EXTRA ENGAGEMENT SECTION (Step 8)
// ============================================================================
const PEER_LEADERBOARD_SAMPLE = [
  { name: "Maya Lin", streak: 14, weeklyAssessments: 4 },
  { name: "Devon Patel", streak: 9, weeklyAssessments: 3 },
  { name: "Sora Takahashi", streak: 6, weeklyAssessments: 2 },
];

export function AssessmentEngagementSection({
  userName,
  userStreak,
  userSubmittedCount,
  leaderboardOptIn,
  weeklyChallengeJoined,
  dailyDoneToday,
  onStartDailyQuickQuiz,
  onJoinWeeklyChallenge,
  onToggleLeaderboard,
}: {
  userName: string;
  userStreak: number;
  userSubmittedCount: number;
  leaderboardOptIn: boolean;
  weeklyChallengeJoined: boolean;
  dailyDoneToday: boolean;
  onStartDailyQuickQuiz: () => void;
  onJoinWeeklyChallenge: () => void;
  onToggleLeaderboard: (enabled: boolean) => void;
}) {
  // Compute days/hours remaining until Sunday midnight
  const challengeCountdown = useMemo(() => {
    const now = new Date();
    const day = now.getDay();
    const daysUntilSunday = (7 - day) % 7;
    const end = new Date(now);
    end.setDate(now.getDate() + daysUntilSunday);
    end.setHours(23, 59, 59, 999);
    const diffHrs = Math.max(1, Math.floor((end.getTime() - now.getTime()) / (60 * 60 * 1000)));
    const d = Math.floor(diffHrs / 24);
    const h = diffHrs % 24;
    return `${d}d ${h}h left`;
  }, []);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Daily 5-minute Quick Quiz */}
      <div className="flex flex-col justify-between rounded-[20px] border border-border bg-surface p-5 space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Badge variant={dailyDoneToday ? "success" : "default"} size="sm">
              <Fire className="h-3 w-3 mr-1" aria-hidden="true" />
              {dailyDoneToday ? "Streak Protected Today" : "Daily 5-Min Quick Quiz"}
            </Badge>
            <span className="text-xs font-semibold text-text-muted">5 questions</span>
          </div>
          <h3 className="font-display text-base font-bold text-text">
            Quick Concept Warmup
          </h3>
          <p className="text-xs text-text-muted">
            Targeted 5-question practice from your weak topics. Zero grading pressure, protects your daily streak.
          </p>
        </div>
        <Button
          onClick={onStartDailyQuickQuiz}
          variant={dailyDoneToday ? "outline" : "default"}
          className="w-full rounded-xl gap-2 min-h-[44px]"
        >
          <PlayFill className="h-4 w-4" aria-hidden="true" />
          <span>{dailyDoneToday ? "Practice again" : "Start 5-min quiz"}</span>
        </Button>
      </div>

      {/* Weekly Challenge */}
      <div className="flex flex-col justify-between rounded-[20px] border border-border bg-surface p-5 space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Badge variant="warning" size="sm">
              <TrophyFill className="h-3 w-3 mr-1" aria-hidden="true" />
              Weekly Challenge • 1.5x XP
            </Badge>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-text-muted">
              <Stopwatch className="h-3.5 w-3.5" aria-hidden="true" />
              {challengeCountdown}
            </span>
          </div>
          <h3 className="font-display text-base font-bold text-text">
            Finish 2 Assessments at 75%+
          </h3>
          <p className="text-xs text-text-muted">
            Join this week’s cohort sprint to unlock a bonus Gold Challenge badge on your portfolio.
          </p>
        </div>
        <Button
          onClick={onJoinWeeklyChallenge}
          variant={weeklyChallengeJoined ? "outline" : "secondary"}
          className="w-full rounded-xl gap-2 min-h-[44px]"
        >
          <AwardFill className="h-4 w-4" aria-hidden="true" />
          <span>
            {weeklyChallengeJoined ? "Challenge Active — Keep going!" : "Join Weekly Challenge"}
          </span>
        </Button>
      </div>

      {/* Optional Opt-In Friendly Connections Leaderboard */}
      <div className="flex flex-col justify-between rounded-[20px] border border-border bg-surface p-5 space-y-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PeopleFill className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-text">
                Peer Streak Circle
              </h3>
            </div>
            <Switch
              checked={leaderboardOptIn}
              onCheckedChange={onToggleLeaderboard}
              aria-label="Opt in to connections streak circle"
            />
          </div>

          {!leaderboardOptIn ? (
            <div className="rounded-xl border border-dashed border-border bg-surface-2/40 p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-text">
                <ShieldCheck className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                <span>Private by default</span>
              </div>
              <p className="text-xs text-text-muted">
                Opt in anytime to cheer on connected peers by study streak. Assessment scores are never ranked publicly.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {[
                { name: `${userName} (You)`, streak: userStreak, weeklyAssessments: userSubmittedCount, isYou: true },
                ...PEER_LEADERBOARD_SAMPLE.map((p) => ({ ...p, isYou: false })),
              ]
                .sort((a, b) => b.streak - a.streak)
                .map((peer) => (
                  <div
                    key={peer.name}
                    className={cn(
                      "flex items-center justify-between rounded-xl px-3 py-2 text-xs",
                      peer.isYou ? "bg-primary/10 font-bold text-primary" : "bg-surface-2/60 text-text",
                    )}
                  >
                    <span className="truncate">{peer.name}</span>
                    <span className="inline-flex items-center gap-1 shrink-0 font-semibold">
                      <Fire className="h-3 w-3 text-warning" aria-hidden="true" />
                      {peer.streak}d • {peer.weeklyAssessments} done
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
        <p className="text-[11px] text-text-muted">
          Encouragement only • only streak & completed counts are shared
        </p>
      </div>
    </div>
  );
}
