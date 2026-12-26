import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import {
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
} from "recharts";
import {
  ArrowLeft,
  ArrowRepeat,
  ArrowRight,
  Bell,
  BoxArrowUpRight,
  CalendarEvent,
  CheckCircleFill,
  Compass,
  Download,
  ExclamationTriangle,
  InfoCircle,
  PauseCircle,
  PlayFill,
  QuestionCircle,
  Shuffle,
  Sliders,
  Trash,
} from "react-bootstrap-icons";
import {
  buildPersonalizedLearningPlan,
  CATALOG_COURSES,
  CatalogCourseEntry,
  exportPlanToIcs,
  GeneratedLearningPlan,
  OnboardingAnswers,
  PlanCourseItem,
  PreferredDay,
} from "@/lib/onboarding-engine";
import { usePreferences } from "@/lib/preferences";
import { SPRING_TOKENS } from "@/lib/motion";
import { cn } from "@/lib/utils";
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
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "@/components/ui/toast";
import { BuildingPlanIllustration } from "./OnboardingIllustrations";

const DAYS_ORDER: PreferredDay[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatDateWithYear(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export interface PlanRevealViewProps {
  answers: OnboardingAnswers;
  onUpdateHours: (hours: number) => void;
  onActivatePlan: (plan: GeneratedLearningPlan) => Promise<void>;
  onPausePlan: (plan: GeneratedLearningPlan) => Promise<void>;
  onRegenerate: () => void;
  onDeleteSurveyData: () => Promise<void>;
}

export function PlanRevealView({
  answers,
  onUpdateHours,
  onActivatePlan,
  onPausePlan,
  onRegenerate,
  onDeleteSurveyData,
}: PlanRevealViewProps) {
  const navigate = useNavigate();
  const { prefersReducedMotion, haptic } = usePreferences();

  const [isBuilding, setIsBuilding] = useState(true);
  const [buildPhaseIdx, setBuildPhaseIdx] = useState(0);
  const [swapTargetItem, setSwapTargetItem] = useState<PlanCourseItem | null>(null);
  const [customCourseOverrides, setCustomCourseOverrides] = useState<Record<string, CatalogCourseEntry>>({});
  const [scheduleDayOverrides, setScheduleDayOverrides] = useState<Record<string, PreferredDay>>({});
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isSavingPlan, setIsSavingPlan] = useState(false);
  const [activeWhyId, setActiveWhyId] = useState<string | null>(null);
  const [draggedSessionId, setDraggedSessionId] = useState<string | null>(null);

  const effectiveCatalog = useMemo(() => {
    const map = new Map(CATALOG_COURSES.map((c) => [c.id, c]));
    return Object.keys(customCourseOverrides).length === 0
      ? CATALOG_COURSES
      : Array.from(map.values());
  }, [customCourseOverrides]);

  const basePlan = useMemo(
    () => buildPersonalizedLearningPlan(answers, effectiveCatalog),
    [answers, effectiveCatalog],
  );

  // Apply swapped courses or dragged session day overrides cleanly
  const plan: GeneratedLearningPlan = useMemo(() => {
    const overriddenItems = basePlan.items.map((item) => {
      const replacement = customCourseOverrides[item.courseId];
      if (!replacement) return item;
      return {
        ...item,
        courseId: replacement.id,
        courseTitle: replacement.title,
        domain: replacement.domain,
        difficulty: replacement.difficulty,
        durationHours: replacement.durationHours,
        reason: `Swapped in by you while targeting ${basePlan.targetRole}.`,
      };
    });

    const overriddenSchedule = basePlan.weeklySchedule.map((sess) => ({
      ...sess,
      day: scheduleDayOverrides[sess.id] || sess.day,
    }));

    return {
      ...basePlan,
      items: overriddenItems,
      weeklySchedule: overriddenSchedule,
    };
  }, [basePlan, customCourseOverrides, scheduleDayOverrides]);

  const buildStages = useMemo(
    () => [
      `Matching your skills to ${plan.targetRole}...`,
      "Checking course prerequisites and durations...",
      `Fitting sessions into ${plan.hoursPerWeek} hours a week...`,
    ],
    [plan.targetRole, plan.hoursPerWeek],
  );

  // 2.2-second calm building stage (no fake percentage progress)
  useEffect(() => {
    if (prefersReducedMotion) {
      setIsBuilding(false);
      return;
    }
    setIsBuilding(true);
    setBuildPhaseIdx(0);
    const t1 = window.setTimeout(() => setBuildPhaseIdx(1), 750);
    const t2 = window.setTimeout(() => setBuildPhaseIdx(2), 1500);
    const done = window.setTimeout(() => {
      setIsBuilding(false);
      haptic("success");
      try {
        confetti({
          particleCount: 48,
          spread: 60,
          origin: { y: 0.65 },
        });
      } catch {}
    }, 2200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(done);
    };
  }, []);

  const handleDownloadIcs = () => {
    const ics = exportPlanToIcs(plan);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `edusync-${plan.targetRole.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Calendar file downloaded", {
      description: "Import the .ics file into Google Calendar, Outlook, or Apple Calendar.",
    });
  };

  const handleMoveSessionDay = (sessionId: string, currentDay: PreferredDay, dir: -1 | 1) => {
    const idx = DAYS_ORDER.indexOf(currentDay);
    const nextDay = DAYS_ORDER[(idx + dir + DAYS_ORDER.length) % DAYS_ORDER.length];
    setScheduleDayOverrides((prev) => ({ ...prev, [sessionId]: nextDay }));
  };

  const swapAlternatives = useMemo(() => {
    if (!swapTargetItem) return [];
    const currentIds = new Set(plan.items.map((i) => i.courseId));
    return CATALOG_COURSES.filter(
      (c) => !currentIds.has(c.id) && (c.domain === plan.mappedDomain || c.difficulty === swapTargetItem.difficulty),
    );
  }, [swapTargetItem, plan.items, plan.mappedDomain]);

  const firstItem = plan.items[0] || null;

  if (isBuilding) {
    return (
      <div className="mx-auto flex min-h-[62vh] max-w-xl flex-col items-center justify-center px-4 text-center space-y-6">
        <BuildingPlanIllustration />
        <div className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-text">
            Building your pathway
          </h2>
          <p
            aria-live="polite"
            className="text-sm font-medium text-primary min-h-[24px]"
          >
            {buildStages[buildPhaseIdx]}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-text-muted">
          {buildStages.map((stage, i) => (
            <span
              key={stage}
              className={cn(
                "h-2 w-8 rounded-full transition-colors",
                i <= buildPhaseIdx ? "bg-primary" : "bg-border",
              )}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0.01, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_TOKENS.smooth}
      className="mx-auto w-full max-w-[1120px] space-y-6 pb-16"
    >
      {/* Hero Summary Card */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <Badge variant="subtle" size="sm">
              Ready for review
            </Badge>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-text">
              {plan.summaryHeadline}
            </h1>
            <p className="text-sm text-text-muted leading-relaxed">
              {plan.summaryReason}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onRegenerate}
              className="rounded-xl gap-1.5"
            >
              <ArrowRepeat className="h-3.5 w-3.5" />
              <span>Edit answers</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await onPausePlan({ ...plan, status: "paused" });
              }}
              className="rounded-xl gap-1.5"
            >
              <PauseCircle className="h-3.5 w-3.5" />
              <span>Save as paused</span>
            </Button>
          </div>
        </div>

        {/* Metrics + Live Hours Recalculator */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 pt-1">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
            <div className="rounded-xl border border-border bg-surface-2/50 p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Target Role
              </span>
              <p className="mt-1 font-display text-sm font-bold text-text">
                {plan.targetRole}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-2/50 p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Weekly Pace
              </span>
              <p className="mt-1 font-display text-sm font-bold text-primary tabular-nums">
                {plan.hoursPerWeek} hrs / wk
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-2/50 p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Total Study
              </span>
              <p className="mt-1 font-display text-sm font-bold text-text tabular-nums">
                {plan.totalHours} hrs ({plan.items.length} courses)
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-2/50 p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Estimated Finish
              </span>
              <p className="mt-1 font-display text-sm font-bold text-text">
                {plan.totalHours > 0 ? formatDateWithYear(plan.projectedCompletionIso) : "Flexible"}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-border bg-surface-2/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-text">
                <Sliders className="h-3.5 w-3.5 text-primary" />
                Adjust weekly hours (recalculates live)
              </span>
              <span className="font-bold text-primary tabular-nums">
                {answers.hoursPerWeek} hrs/week
              </span>
            </div>
            <Slider
              min={2}
              max={20}
              step={1}
              value={[answers.hoursPerWeek]}
              onValueChange={([val]) => onUpdateHours(val)}
              aria-label="Weekly study hours"
            />
            <p className="text-[11px] text-text-muted">
              About {Math.round((answers.hoursPerWeek * 60) / 7)} minutes per day across{" "}
              {plan.projectedWeeks} weeks.
            </p>
          </div>
        </div>

        {/* Honest Deadline Fit Banner */}
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs",
            plan.deadlineFits
              ? "border-success/35 bg-success/10 text-text"
              : "border-warning/40 bg-warning/10 text-text",
          )}
        >
          <div className="flex items-start gap-2.5">
            {plan.deadlineFits ? (
              <CheckCircleFill className="h-4 w-4 text-success shrink-0 mt-0.5" />
            ) : (
              <ExclamationTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{plan.deadlineMessage}</span>
          </div>
          {!plan.deadlineFits && plan.recommendedHoursToFit && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => onUpdateHours(plan.recommendedHoursToFit!)}
              className="rounded-lg bg-surface"
            >
              Adjust to {plan.recommendedHoursToFit} hrs/week
            </Button>
          )}
        </div>

        {/* Catalog Gap Notice (Honest, no fabricated courses) */}
        {plan.catalogGapNotice && (
          <div className="rounded-xl border border-border bg-surface-2/60 p-4 space-y-2.5 text-xs">
            <div className="flex items-start gap-2 text-text">
              <InfoCircle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
              <span className="font-medium leading-relaxed">{plan.catalogGapNotice}</span>
            </div>
            {plan.curatedGapResources.length > 0 && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pl-6">
                {plan.curatedGapResources.map((res) => (
                  <a
                    key={res.url}
                    href={res.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 hover:border-primary/40"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-text truncate">{res.title}</p>
                      <p className="text-[11px] text-text-muted truncate">{res.source}</p>
                    </div>
                    <BoxArrowUpRight className="h-3.5 w-3.5 text-primary shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Start Here + Skill Radar Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 flex flex-col gap-5">
          {firstItem && (
            <section className="rounded-2xl border-2 border-primary/35 bg-surface p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="default" size="sm">
                  Start here · First lesson
                </Badge>
                <span className="text-xs font-semibold text-text-muted">
                  Week {firstItem.weekStart} · {firstItem.durationHours} hrs
                </span>
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-xl font-bold text-text">
                  {firstItem.courseTitle}
                </h2>
                <p className="text-xs text-text-muted">{firstItem.reason}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {firstItem.skillsGained.map((sk) => (
                  <span
                    key={sk}
                    className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-text"
                  >
                    {sk}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button
                  size="lg"
                  disabled={isSavingPlan}
                  onClick={async () => {
                    setIsSavingPlan(true);
                    try {
                      await onActivatePlan({ ...plan, status: "active" });
                    } finally {
                      setIsSavingPlan(false);
                    }
                  }}
                  className="rounded-xl gap-2 font-bold"
                >
                  <PlayFill className="h-4 w-4" />
                  <span>{isSavingPlan ? "Starting..." : "Start my plan"}</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={handleDownloadIcs}
                  className="rounded-xl gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Add to calendar (.ics)</span>
                </Button>
              </div>
            </section>
          )}

          {/* Blocker Tuning & Mastered "Test Out" Offer */}
          {(plan.blockerTuningNotes.length > 0 || plan.testOutCandidates.length > 0) && (
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm space-y-3">
              {plan.blockerTuningNotes.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="font-display text-sm font-bold text-text">
                    Tuned for your study habits
                  </h3>
                  <ul className="space-y-1 text-xs text-text-muted">
                    {plan.blockerTuningNotes.map((note) => (
                      <li key={note} className="flex items-start gap-2">
                        <CheckCircleFill className="h-3.5 w-3.5 text-success shrink-0 mt-0.5" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {plan.testOutCandidates.length > 0 && (
                <div className="border-t border-border pt-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-text">
                      Skipped topics you already know
                    </p>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => navigate({ to: "/assessments" })}
                      className="rounded-lg"
                    >
                      Verify by testing out
                    </Button>
                  </div>
                  <p className="text-[11px] text-text-muted">
                    You rated{" "}
                    {plan.testOutCandidates.map((t) => t.skillName).join(", ")}{" "}
                    at or above role level, so their intro courses were omitted.
                  </p>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Starting Point Skill Radar */}
        <section className="lg:col-span-5 rounded-2xl border border-border bg-surface p-5 shadow-sm flex flex-col justify-between">
          <div className="space-y-1">
            <h3 className="font-display text-base font-bold text-text">
              Starting skill baseline
            </h3>
            <p className="text-xs text-text-muted">
              Current level vs {plan.targetRole} target
            </p>
          </div>

          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={plan.radarData}>
                <PolarGrid stroke="var(--border)" />
                <PolarAngleAxis
                  dataKey="skill"
                  tick={{ fill: "var(--text-muted)", fontSize: 10 }}
                />
                <Radar
                  name="Target"
                  dataKey="target"
                  stroke="var(--border)"
                  fill="var(--border)"
                  fillOpacity={0.22}
                />
                <Radar
                  name="Your start"
                  dataKey="current"
                  stroke="var(--primary)"
                  fill="var(--primary)"
                  fillOpacity={0.35}
                />
                <RechartsTooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Vertical Milestone Roadmap */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-text">
              Your milestone roadmap
            </h2>
            <p className="text-xs text-text-muted">
              Ordered by prerequisites so each concept builds smoothly on the last.
            </p>
          </div>
          <Badge variant="subtle" size="sm">
            {plan.milestones.length} milestones
          </Badge>
        </div>

        <div className="space-y-5">
          {plan.milestones.map((m, mIdx) => (
            <div
              key={m.title}
              className="relative pl-6 border-l-2 border-border space-y-3"
            >
              <span
                aria-hidden="true"
                className="absolute -left-[9px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-primary bg-surface text-[9px] font-bold text-primary"
              >
                {mIdx + 1}
              </span>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-text">
                    {m.title}
                  </h3>
                  <p className="text-xs text-text-muted">
                    Skills gained: {m.skillsGained.join(" · ")}
                  </p>
                </div>
                <span className="text-xs font-semibold text-text-muted tabular-nums">
                  {m.totalHours} hrs
                </span>
              </div>

              <div className="space-y-2">
                {m.items.map((item) => (
                  <div
                    key={item.courseId}
                    className="rounded-xl border border-border bg-surface-2/40 p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm font-bold text-text truncate">
                            {item.order}. {item.courseTitle}
                          </span>
                          <Badge variant="subtle" size="sm">
                            {item.difficulty}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-text-muted mt-0.5">
                          Weeks {item.weekStart}–{item.weekEnd} · {item.durationHours} hrs ({formatDateWithYear(item.startDateIso)} – {formatDateWithYear(item.endDateIso)})
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() =>
                            setActiveWhyId(activeWhyId === item.courseId ? null : item.courseId)
                          }
                          className="gap-1 rounded-lg"
                        >
                          <QuestionCircle className="h-3.5 w-3.5" />
                          <span>Why this?</span>
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => setSwapTargetItem(item)}
                          className="gap-1 rounded-lg"
                        >
                          <Shuffle className="h-3 w-3" />
                          <span>Swap</span>
                        </Button>
                      </div>
                    </div>

                    {activeWhyId === item.courseId && (
                      <div className="rounded-lg border border-primary/25 bg-primary/8 px-3 py-2 text-xs text-text">
                        {item.reason}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Weekly Calendar (Drag & Drop + Keyboard Move) */}
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-text flex items-center gap-2">
              <CalendarEvent className="h-4 w-4 text-primary" />
              <span>First 3 weeks schedule</span>
            </h2>
            <p className="text-xs text-text-muted">
              Drag any study block to another day, or use the arrows for keyboard adjustments.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-text cursor-pointer">
            <Bell className="h-3.5 w-3.5 text-primary" />
            <span>Remind me on chosen days</span>
            <Switch
              checked={remindersEnabled}
              onCheckedChange={(v) => {
                setRemindersEnabled(v);
                toast.success(v ? "Study reminders enabled" : "Study reminders paused");
              }}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
          {DAYS_ORDER.map((day) => {
            const daySessions = plan.weeklySchedule.filter((s) => s.day === day);
            return (
              <div
                key={day}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedSessionId) {
                    setScheduleDayOverrides((prev) => ({
                      ...prev,
                      [draggedSessionId]: day,
                    }));
                    setDraggedSessionId(null);
                  }
                }}
                className="min-h-[128px] rounded-xl border border-border bg-surface-2/35 p-2.5 space-y-2"
              >
                <p className="text-xs font-bold text-text">{day}</p>
                {daySessions.length === 0 ? (
                  <p className="text-[11px] text-text-muted italic pt-2">Rest day</p>
                ) : (
                  daySessions.map((sess) => (
                    <div
                      key={sess.id}
                      draggable
                      onDragStart={() => setDraggedSessionId(sess.id)}
                      className="rounded-lg border border-primary/25 bg-surface p-2 text-[11px] shadow-xs space-y-1.5 cursor-grab active:cursor-grabbing"
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold text-primary">
                        <span>W{sess.weekNumber} · {sess.timeOfDay}</span>
                        <span>{sess.durationMinutes}m</span>
                      </div>
                      <p className="font-semibold text-text line-clamp-2 leading-snug">
                        {sess.courseTitle}
                      </p>
                      <div className="flex items-center justify-end gap-1 pt-0.5">
                        <button
                          type="button"
                          aria-label={`Move ${sess.courseTitle} session from ${day} to previous day`}
                          onClick={() => handleMoveSessionDay(sess.id, day, -1)}
                          className="rounded border border-border p-0.5 text-text-muted hover:text-text cursor-pointer"
                        >
                          <ArrowLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${sess.courseTitle} session from ${day} to next day`}
                          onClick={() => handleMoveSessionDay(sess.id, day, 1)}
                          className="rounded border border-border p-0.5 text-text-muted hover:text-text cursor-pointer"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Sticky Action + Privacy Footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <div className="text-xs text-text-muted space-y-1 max-w-xl">
          <p className="font-semibold text-text">Your pathway privacy</p>
          <p>
            Your answers and skill ratings stay private and are used only to build and adapt your course recommendations unless you share your public portfolio.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDeleteDialogOpen(true)}
            className="rounded-xl text-danger border-danger/35 hover:bg-danger/10 gap-1.5"
          >
            <Trash className="h-3.5 w-3.5" />
            <span>Delete survey data</span>
          </Button>
          <Button
            size="lg"
            disabled={isSavingPlan}
            onClick={async () => {
              setIsSavingPlan(true);
              try {
                await onActivatePlan({ ...plan, status: "active" });
              } finally {
                setIsSavingPlan(false);
              }
            }}
            className="rounded-xl font-bold gap-2"
          >
            <Compass className="h-4 w-4" />
            <span>{isSavingPlan ? "Saving..." : "Start my plan"}</span>
          </Button>
        </div>
      </div>

      {/* Swap Course Dialog */}
      <Dialog open={Boolean(swapTargetItem)} onOpenChange={(o) => !o && setSwapTargetItem(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Swap course</DialogTitle>
            <DialogDescription>
              Choose a catalog alternative to replace{" "}
              <strong>{swapTargetItem?.courseTitle}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {swapAlternatives.length === 0 ? (
              <p className="text-xs text-text-muted py-4 text-center">
                No additional alternatives are available in this domain yet.
              </p>
            ) : (
              swapAlternatives.map((alt) => (
                <button
                  key={alt.id}
                  type="button"
                  onClick={() => {
                    if (swapTargetItem) {
                      setCustomCourseOverrides((prev) => ({
                        ...prev,
                        [swapTargetItem.courseId]: alt,
                      }));
                      toast.success("Course updated");
                    }
                    setSwapTargetItem(null);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/40 p-3 text-left hover:border-primary/40 cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-bold text-text">{alt.title}</p>
                    <p className="text-[11px] text-text-muted">
                      {alt.difficulty} · {alt.durationHours} hrs
                    </p>
                  </div>
                  <Badge variant="subtle" size="sm">
                    {alt.domain}
                  </Badge>
                </button>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Survey Data Confirmation */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete your survey answers &amp; plan?</DialogTitle>
            <DialogDescription>
              This removes your saved responses, skill baseline, and generated learning plan. Your earned XP and course progress stay intact.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                setDeleteDialogOpen(false);
                await onDeleteSurveyData();
              }}
            >
              Delete survey data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
