import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDownShort,
  ArrowRightShort,
  ArrowUpShort,
  BarChartSteps,
  BriefcaseFill,
  ClockHistory,
  Fire,
  FlagFill,
  JournalCheck,
  LightningChargeFill,
  LockFill,
  Stars,
} from "react-bootstrap-icons";
import { useDashboardStore } from "@/lib/store";
import { useProgress } from "@/lib/useProgress";
import { pluralize } from "@/lib/formatters";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { AnimatedNumber, StaggerItem, StaggerList } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const XP_PER_LEVEL = 5000;
const LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;

const DOMAIN_TOP_SKILLS: Record<string, string[]> = {
  Frontend: ["React", "TypeScript", "UI Architecture"],
  Backend: ["Node.js", "SQL & Postgres", "REST APIs"],
  Mobile: ["React Native", "Navigation", "Offline Sync"],
  AI: ["Python", "PyTorch", "Model Eval"],
};

function IconTile({
  children,
  tone = "primary",
  tooltip,
}: {
  children: React.ReactNode;
  tone?: "primary" | "accent" | "success" | "warning";
  tooltip: string;
}) {
  const toneStyles: Record<string, React.CSSProperties> = {
    primary: {
      background:
        "linear-gradient(135deg, color-mix(in srgb, var(--primary) 18%, transparent), color-mix(in srgb, var(--accent) 10%, transparent))",
      borderColor: "color-mix(in srgb, var(--primary) 28%, transparent)",
      color: "var(--primary)",
    },
    accent: {
      background:
        "linear-gradient(135deg, color-mix(in srgb, var(--accent) 18%, transparent), color-mix(in srgb, var(--primary) 10%, transparent))",
      borderColor: "color-mix(in srgb, var(--accent) 28%, transparent)",
      color: "var(--accent)",
    },
    success: {
      background:
        "linear-gradient(135deg, color-mix(in srgb, var(--success) 18%, transparent), color-mix(in srgb, var(--primary) 8%, transparent))",
      borderColor: "color-mix(in srgb, var(--success) 28%, transparent)",
      color: "var(--success)",
    },
    warning: {
      background:
        "linear-gradient(135deg, color-mix(in srgb, var(--warning) 20%, transparent), color-mix(in srgb, var(--primary) 8%, transparent))",
      borderColor: "color-mix(in srgb, var(--warning) 30%, transparent)",
      color: "var(--warning)",
    },
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          onClick={(e) => e.stopPropagation()}
          style={toneStyles[tone]}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={tooltip}
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[220px] text-center">
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
}

function TrendChip({ value }: { value?: string | number | null }) {
  if (value === undefined || value === null) return null;
  const raw = String(value).trim();
  if (!raw || raw === "0" || raw === "0%" || raw === "+0" || raw === "+0%") return null;
  const isNegative = raw.startsWith("-");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums",
        isNegative
          ? "border-danger/30 bg-danger/12 text-danger"
          : "border-success/30 bg-success/12 text-success",
      )}
    >
      {isNegative ? (
        <ArrowDownShort className="h-4 w-4 -ml-0.5" aria-hidden="true" />
      ) : (
        <ArrowUpShort className="h-4 w-4 -ml-0.5" aria-hidden="true" />
      )}
      <span>{raw}</span>
    </span>
  );
}

function WeeklyGoalRing({ completed, target }: { completed: number; target: number }) {
  const { prefersReducedMotion } = usePreferences();
  const size = 62;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = target > 0 ? Math.min(1, Math.max(0, completed / target)) : 0;
  const offset = circumference * (1 - pct);

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={completed}
      aria-valuemin={0}
      aria-valuemax={target}
      aria-label={`${completed} of ${target} weekly study hours`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-2)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={prefersReducedMotion ? false : { strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={SPRING_TOKENS.smooth}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-display text-base font-extrabold text-text tabular-nums">
          <AnimatedNumber value={completed} />
        </span>
        <span className="text-[9px] font-semibold text-text-muted">/{target}h</span>
      </div>
    </div>
  );
}

function CareerSemicircleGauge({
  score,
  locked,
}: {
  score: number;
  locked: boolean;
}) {
  const { prefersReducedMotion } = usePreferences();
  const radius = 44;
  const strokeWidth = 8;
  const arcLength = Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const targetOffset = arcLength * (1 - clamped / 100);

  return (
    <div className="relative flex flex-col items-center justify-end pt-1">
      <svg
        width="112"
        height="64"
        viewBox="0 0 112 64"
        className="overflow-visible"
        aria-label={locked ? "Career Fit Score locked" : `Career Fit Score ${clamped}%`}
      >
        <path
          d="M 12 56 A 44 44 0 0 1 100 56"
          fill="none"
          stroke="var(--surface-2)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        {!locked && (
          <motion.path
            d="M 12 56 A 44 44 0 0 1 100 56"
            fill="none"
            stroke="var(--primary)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={arcLength}
            initial={prefersReducedMotion ? false : { strokeDashoffset: arcLength }}
            animate={{ strokeDashoffset: targetOffset }}
            transition={SPRING_TOKENS.smooth}
          />
        )}
      </svg>
      <div className="absolute bottom-1 flex items-center justify-center">
        {locked ? (
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface-2 text-text-muted border border-border">
            <LockFill className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        ) : (
          <span className="font-display text-xl font-extrabold text-text tabular-nums">
            <AnimatedNumber value={clamped} suffix="%" />
          </span>
        )}
      </div>
    </div>
  );
}

export function StatCardsSkeleton() {
  return (
    <div className="mb-6 w-full space-y-5" aria-label="Loading dashboard metrics">
      <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5">
            <Skeleton className="h-12 w-12 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <div className="flex-1 space-y-2 lg:px-6">
            <Skeleton className="h-3 w-full rounded-full" />
            <Skeleton className="h-3 w-56" />
          </div>
          <div className="flex items-center gap-2.5">
            <Skeleton className="h-9 w-20 rounded-xl" />
            <Skeleton className="h-10 w-28 rounded-xl" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex min-h-[210px] flex-col justify-between rounded-[20px] border border-border bg-surface p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-11 w-11 rounded-xl" />
              <Skeleton className="h-5 w-12 rounded-full" />
            </div>
            <div className="space-y-2.5 my-3">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3.5 w-32" />
            </div>
            <Skeleton className="h-8 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function StatCardsWeb() {
  const store = useDashboardStore();
  const progress = useProgress();
  const navigate = useNavigate();
  const { prefersReducedMotion, haptic } = usePreferences();

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const userXp = progress.xp;
  const prevXpRef = useRef<number>(userXp);
  const [xpSparkKey, setXpSparkKey] = useState(0);

  useEffect(() => {
    if (userXp > prevXpRef.current) {
      setXpSparkKey((k) => k + 1);
      haptic("success");
    }
    prevXpRef.current = userXp;
  }, [userXp, haptic]);

  const level = progress.level;
  const xpInLevel = progress.xpInLevel;
  const xpRemaining = progress.xpToNextLevel;
  const xpSegments = 5;
  const segmentSize = XP_PER_LEVEL / xpSegments;

  const streak = progress.streak;
  const targetHours = store.recommendations?.weeklyHoursTarget || 5;
  const enrolled = store.enrolledCourses || [];
  const suggested = store.suggestedCourses || store.recommendations?.courses || [];

  const completedCourses = enrolled.filter((c) => c.progress === 100);
  const inProgressCourses = enrolled.filter((c) => c.progress > 0 && c.progress < 100);
  const notStartedCourses = enrolled.filter((c) => !c.progress || c.progress === 0);
  const completedCount = completedCourses.length;
  const inProgressCount = inProgressCourses.length;

  const weeklyDoneHours = useMemo(() => {
    if (enrolled.length === 0) return 2;
    const avgProgress =
      enrolled.reduce((sum, c) => sum + (Number(c.progress) || 0), 0) / enrolled.length;
    const derived = Math.round((avgProgress / 100) * targetHours);
    return Math.min(targetHours, Math.max(2, derived));
  }, [enrolled, targetHours]);
  const weeklyLeftHours = Math.max(0, targetHours - weeklyDoneHours);

  const weeklySparkline = [
    { day: "M", pct: 45 },
    { day: "T", pct: 75 },
    { day: "W", pct: 55 },
    { day: "T", pct: 90 },
    { day: "F", pct: 65 },
    { day: "S", pct: 35 },
    { day: "S", pct: 80 },
  ];

  const userProficiency = (store.surveyAnswers?.proficiency || "Beginner") as string;
  const currentStepIdx = Math.max(
    0,
    LEVELS.findIndex((lvl) => lvl.toLowerCase() === userProficiency.toLowerCase()),
  );
  const targetStepIdx = currentStepIdx < LEVELS.length - 1 ? currentStepIdx + 1 : LEVELS.length - 1;

  const fitScore = progress.careerFitScore ?? 0;
  const hasEnoughFitData = progress.hasEnoughCareerFitData;
  const focusDomain = store.surveyAnswers?.focusDomain || "Mobile";
  const topSkills = useMemo(() => {
    if (progress.topSkills.length > 0) {
      return progress.topSkills.map((s) => `${s.skill} ${s.bestPct}%`);
    }
    const courses = store.recommendations?.courses;
    if (Array.isArray(courses) && courses.length > 0) {
      const uniqueSubjects = Array.from(
        new Set(courses.map((c) => c.subject).filter(Boolean)),
      );
      if (uniqueSubjects.length > 0) {
        return uniqueSubjects.slice(0, 3);
      }
    }
    return DOMAIN_TOP_SKILLS[focusDomain] || DOMAIN_TOP_SKILLS.Mobile;
  }, [progress.topSkills, store.recommendations, focusDomain]);

  const nextCourseTitle =
    inProgressCourses[0]?.title ||
    enrolled[0]?.title ||
    suggested[0]?.title ||
    "";

  const handleEarnXp = () => {
    haptic("tap");
    if (nextCourseTitle) {
      navigate({ to: "/course-learn", search: { course: nextCourseTitle } as any });
    } else {
      navigate({ to: "/assessments" });
    }
  };

  const handleCardScroll = () => {
    const el = carouselRef.current;
    if (!el) return;
    const cardWidth = el.clientWidth * 0.84;
    if (cardWidth <= 0) return;
    const idx = Math.round(el.scrollLeft / cardWidth);
    setActiveSlide(Math.max(0, Math.min(3, idx)));
  };

  const scrollToSlide = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const cardWidth = el.clientWidth * 0.84 + 20;
    el.scrollTo({
      left: idx * cardWidth,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
    setActiveSlide(idx);
  };

  const totalDots = Math.max(enrolled.length, 4);
  const courseDots = Array.from({ length: Math.min(8, totalDots) }).map((_, i) => {
    if (i < completedCount) return "completed";
    if (i < completedCount + inProgressCount) return "in-progress";
    if (i < enrolled.length) return "not-started";
    return "empty";
  });

  const interactiveCardClass =
    "group relative flex h-full min-h-[214px] flex-col justify-between rounded-[20px] border border-border bg-surface p-5 text-left shadow-sm transition-all duration-150 hover:shadow-md hover:border-primary/40";

  return (
    <StaggerList className="mb-6 w-full space-y-5">
      {/* ===================================================================== */}
      {/* ROW 1: FULL-WIDTH "LEVEL & XP" HERO CARD                              */}
      {/* ===================================================================== */}
      <StaggerItem>
        <div className="relative overflow-hidden rounded-[20px] border border-border bg-surface p-5 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            {/* Left: Gradient Ring Level Badge + Level Label */}
            <div className="flex items-center gap-3.5 shrink-0">
              <div className="relative flex h-14 w-14 items-center justify-center rounded-full p-[3px] shadow-xs"
                style={{
                  background: "conic-gradient(from 140deg, var(--primary), var(--accent), var(--primary))",
                }}
              >
                <div className="flex h-full w-full items-center justify-center rounded-full bg-surface">
                  <span className="font-display text-lg font-extrabold text-text tabular-nums">
                    <AnimatedNumber value={level} />
                  </span>
                </div>
                <AnimatePresence>
                  {xpSparkKey > 0 && !prefersReducedMotion && (
                    <motion.span
                      key={xpSparkKey}
                      initial={{ opacity: 0.9, scale: 0.7 }}
                      animate={{ opacity: 0, scale: 1.45 }}
                      exit={{ opacity: 0 }}
                      transition={SPRING_TOKENS.bouncy}
                      className="pointer-events-none absolute -right-1 -top-1 text-primary"
                    >
                      <Stars className="h-4 w-4" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <IconTile
                    tone="primary"
                    tooltip="Earn XP by completing lessons, quizzes, and daily streaks."
                  >
                    <LightningChargeFill className="h-5 w-5" aria-hidden="true" />
                  </IconTile>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                      XP &amp; Rank
                    </p>
                    <h3 className="font-display text-base font-bold text-text">
                      Level {level} → Level {level + 1}
                    </h3>
                  </div>
                </div>
              </div>
            </div>

            {/* Center: Segmented XP Bar with Milestone Ticks */}
            <div className="flex-1 min-w-0 lg:px-4">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-display text-sm font-bold text-text tabular-nums">
                  <AnimatedNumber value={xpInLevel} /> / {XP_PER_LEVEL.toLocaleString()} XP
                </span>
                <span className="text-xs font-medium text-text-muted">
                  {userXp === 0
                    ? "Complete your first lesson to earn XP"
                    : `${xpRemaining.toLocaleString()} XP to reach Elite Pathway Learner`}
                </span>
              </div>

              <div
                className="relative grid grid-cols-5 gap-1.5"
                role="progressbar"
                aria-valuenow={xpInLevel}
                aria-valuemin={0}
                aria-valuemax={XP_PER_LEVEL}
                aria-label="Level XP progress"
              >
                {Array.from({ length: xpSegments }).map((_, idx) => {
                  const segStart = idx * segmentSize;
                  const segFill = Math.max(0, Math.min(1, (xpInLevel - segStart) / segmentSize));
                  return (
                    <div
                      key={idx}
                      className="relative h-3 overflow-hidden rounded-full border border-border/60 bg-surface-2"
                    >
                      {userXp === 0 && (
                        <div
                          aria-hidden="true"
                          className="xp-shimmer-bar absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-primary/20 to-transparent"
                        />
                      )}
                      <motion.div
                        className="h-full w-full origin-left rounded-full"
                        style={{
                          background:
                            "linear-gradient(90deg, var(--primary), var(--accent))",
                        }}
                        initial={prefersReducedMotion ? false : { scaleX: 0 }}
                        animate={{ scaleX: segFill }}
                        transition={SPRING_TOKENS.smooth}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="mt-1.5 flex justify-between text-[10px] font-medium text-text-muted tabular-nums">
                <span>0</span>
                <span>1k</span>
                <span>2k</span>
                <span>3k</span>
                <span>4k</span>
                <span>5k</span>
              </div>
            </div>

            {/* Right: Streak Chip + Earn XP CTA */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold text-text"
                style={{
                  background:
                    "linear-gradient(135deg, color-mix(in srgb, var(--warning) 16%, transparent), color-mix(in srgb, var(--danger) 10%, transparent))",
                  borderColor: "color-mix(in srgb, var(--warning) 32%, transparent)",
                }}
              >
                <Fire className="h-4 w-4 text-warning" aria-hidden="true" />
                <span className="tabular-nums">
                  {pluralize(streak, "day streak", "days streak")}
                </span>
              </div>

              <Button
                magnetic
                onClick={handleEarnXp}
                className="rounded-xl gap-1.5 h-10 px-4"
              >
                <LightningChargeFill className="h-4 w-4" aria-hidden="true" />
                <span>Earn XP</span>
              </Button>
            </div>
          </div>
        </div>
      </StaggerItem>

      {/* ===================================================================== */}
      {/* ROW 2: 4 STAT CARDS (4 cols >=1280px, 2 cols tablet, snap carousel <640px) */}
      {/* ===================================================================== */}
      <div className="relative">
        <div
          ref={carouselRef}
          onScroll={handleCardScroll}
          className={cn(
            "flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar",
            "sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 xl:grid-cols-4",
            "[mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)] sm:[mask-image:none]",
          )}
        >
          {/* CARD 1: WEEKLY GOAL */}
          <StaggerItem className="w-[84%] shrink-0 snap-center sm:w-auto">
            <motion.article
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              transition={SPRING_TOKENS.snappy}
              className={interactiveCardClass}
            >
              <button
                type="button"
                aria-label="Open Weekly Goal analytics"
                onClick={() => {
                  haptic("tap");
                  navigate({ to: "/evaluation" });
                }}
                className="absolute inset-0 z-0 rounded-[20px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              />
              <div className="pointer-events-none relative z-10 flex items-center justify-between gap-2">
                <div className="pointer-events-auto">
                  <IconTile
                    tone="primary"
                    tooltip="Weekly study hours logged toward your target schedule."
                  >
                    <ClockHistory className="h-5 w-5" aria-hidden="true" />
                  </IconTile>
                </div>
                <TrendChip value={weeklyDoneHours > 0 ? "+2 hrs" : undefined} />
              </div>

              <div className="pointer-events-none relative z-10 my-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-text-muted">Weekly Goal</p>
                  <p className="mt-1 font-display text-lg font-extrabold text-text tabular-nums">
                    <AnimatedNumber value={weeklyDoneHours} /> of {targetHours} hrs
                  </p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    {weeklyLeftHours} hrs left this week
                  </p>
                </div>
                <WeeklyGoalRing completed={weeklyDoneHours} target={targetHours} />
              </div>

              {/* 7-day mini bar sparkline */}
              <div className="pointer-events-none relative z-10 space-y-1">
                <div className="flex h-7 items-end gap-1.5" aria-hidden="true">
                  {weeklySparkline.map((bar, idx) => (
                    <div
                      key={idx}
                      className="flex-1 h-full flex items-end rounded-sm bg-surface-2 overflow-hidden"
                    >
                      <motion.div
                        className="w-full rounded-sm origin-bottom"
                        style={{
                          height: `${bar.pct}%`,
                          backgroundColor:
                            idx === weeklySparkline.length - 1
                              ? "var(--primary)"
                              : "color-mix(in srgb, var(--primary) 55%, transparent)",
                        }}
                        initial={prefersReducedMotion ? false : { scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{ ...SPRING_TOKENS.smooth, delay: idx * 0.03 }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex justify-between text-[9px] font-semibold text-text-muted">
                  {weeklySparkline.map((b, i) => (
                    <span key={i} className="flex-1 text-center">
                      {b.day}
                    </span>
                  ))}
                </div>
              </div>
            </motion.article>
          </StaggerItem>

          {/* CARD 2: COURSES COMPLETED */}
          <StaggerItem className="w-[84%] shrink-0 snap-center sm:w-auto">
            <motion.article
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              transition={SPRING_TOKENS.snappy}
              className={interactiveCardClass}
            >
              <button
                type="button"
                aria-label="Open Courses Completed analytics"
                onClick={() => {
                  haptic("tap");
                  navigate({ to: "/evaluation" });
                }}
                className="absolute inset-0 z-0 rounded-[20px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              />
              <div className="pointer-events-none relative z-10 flex items-center justify-between gap-2">
                <div className="pointer-events-auto">
                  <IconTile
                    tone="success"
                    tooltip="Courses you have finished compared to active enrollments."
                  >
                    <JournalCheck className="h-5 w-5" aria-hidden="true" />
                  </IconTile>
                </div>
                <TrendChip value={completedCount > 0 ? `+${completedCount}` : undefined} />
              </div>

              <div className="pointer-events-none relative z-10 my-3">
                <p className="text-xs font-semibold text-text-muted">Courses Completed</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-display text-3xl font-extrabold text-text tabular-nums">
                    <AnimatedNumber value={completedCount} />
                  </span>
                  <span className="text-xs font-medium text-text-muted">
                    of <span className="font-semibold text-text">{inProgressCount}</span> in progress
                  </span>
                </div>
                {notStartedCourses.length > 0 && (
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    {notStartedCourses.length} queued to start
                  </p>
                )}
              </div>

              <div className="pointer-events-none relative z-10 space-y-2.5">
                <div className="flex items-center gap-1.5" aria-label="Course completion segments">
                  {courseDots.map((status, idx) => (
                    <span
                      key={idx}
                      className={cn(
                        "h-2 flex-1 rounded-full transition-colors",
                        status === "completed" && "bg-success",
                        status === "in-progress" && "bg-primary",
                        status === "not-started" && "bg-primary/25",
                        status === "empty" && "bg-surface-2 border border-border/70",
                      )}
                    />
                  ))}
                </div>

                {completedCount === 0 ? (
                  <button
                    type="button"
                    onClick={handleEarnXp}
                    className="pointer-events-auto relative z-20 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                  >
                    <span>Start a course</span>
                    <ArrowRightShort className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="flex items-center gap-3 text-[10px] font-medium text-text-muted">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-success" /> Done
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-primary" /> Active
                    </span>
                  </div>
                )}
              </div>
            </motion.article>
          </StaggerItem>

          {/* CARD 3: LEVEL TARGET */}
          <StaggerItem className="w-[84%] shrink-0 snap-center sm:w-auto">
            <motion.article
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              transition={SPRING_TOKENS.snappy}
              className={interactiveCardClass}
            >
              <button
                type="button"
                aria-label="Open Level Target profile settings"
                onClick={() => {
                  haptic("tap");
                  navigate({ to: "/profile" });
                }}
                className="absolute inset-0 z-0 rounded-[20px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              />
              <div className="pointer-events-none relative z-10 flex items-center justify-between gap-2">
                <div className="pointer-events-auto">
                  <IconTile
                    tone="accent"
                    tooltip="Your current skill tier and next pathway milestone."
                  >
                    <BarChartSteps className="h-5 w-5" aria-hidden="true" />
                  </IconTile>
                </div>
                <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                  {focusDomain}
                </span>
              </div>

              <div className="pointer-events-none relative z-10 my-3">
                <p className="text-xs font-semibold text-text-muted">Level Target</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-text">
                  {LEVELS[currentStepIdx]}
                </p>
                <p className="mt-0.5 text-xs text-text-muted">
                  Target: <span className="font-semibold text-text">{LEVELS[targetStepIdx]}</span>
                </p>
              </div>

              {/* 3-Step Stepper: Beginner -> Intermediate -> Advanced */}
              <div className="pointer-events-none relative z-10 space-y-1.5">
                <div className="flex items-center gap-1.5">
                  {LEVELS.map((step, idx) => {
                    const isCurrent = idx === currentStepIdx;
                    const isReached = idx < currentStepIdx;
                    const isTarget = idx === targetStepIdx;
                    return (
                      <React.Fragment key={step}>
                        <div
                          className={cn(
                            "flex h-6 items-center justify-center rounded-full px-2 text-[10px] font-bold transition-colors",
                            isCurrent
                              ? "bg-primary text-primary-foreground shadow-xs"
                              : isReached
                                ? "bg-success/15 text-success border border-success/30"
                                : isTarget
                                  ? "bg-accent/12 text-accent border border-accent/35"
                                  : "bg-surface-2 text-text-muted border border-border",
                          )}
                        >
                          {isTarget && (
                            <FlagFill className="mr-1 h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{step.slice(0, 3)}</span>
                        </div>
                        {idx < LEVELS.length - 1 && (
                          <div
                            className={cn(
                              "h-0.5 flex-1 rounded-full",
                              idx < currentStepIdx ? "bg-success" : "bg-border",
                            )}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[9px] font-medium text-text-muted">
                  <span>Beginner</span>
                  <span>Intermediate</span>
                  <span>Advanced</span>
                </div>
              </div>
            </motion.article>
          </StaggerItem>

          {/* CARD 4: CAREER FIT SCORE */}
          <StaggerItem className="w-[84%] shrink-0 snap-center sm:w-auto">
            <motion.article
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
              transition={SPRING_TOKENS.snappy}
              className={interactiveCardClass}
            >
              <button
                type="button"
                aria-label="Open Career Fit Score details"
                onClick={() => {
                  haptic("tap");
                  navigate({ to: hasEnoughFitData ? "/evaluation" : "/assessments" });
                }}
                className="absolute inset-0 z-0 rounded-[20px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              />
              <div className="pointer-events-none relative z-10 flex items-center justify-between gap-2">
                <div className="pointer-events-auto">
                  <IconTile
                    tone="warning"
                    tooltip="Weighted average of your best verified scores across target-role skills."
                  >
                    <BriefcaseFill className="h-5 w-5" aria-hidden="true" />
                  </IconTile>
                </div>
              </div>

              <div className="pointer-events-none relative z-10 mt-2 flex flex-col items-center text-center">
                <p className="text-xs font-semibold text-text-muted self-start">
                  Career Fit Score
                </p>
                <CareerSemicircleGauge score={fitScore} locked={!hasEnoughFitData} />
              </div>

              {!hasEnoughFitData ? (
                <div className="pointer-events-none relative z-10 mt-2 flex flex-col items-center gap-2 text-center">
                  <p className="text-xs font-semibold text-text">
                    Not enough data
                  </p>
                  <p className="text-[11px] leading-snug text-text-muted">
                    Complete 1 graded assessment to unlock
                  </p>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => {
                      haptic("tap");
                      navigate({ to: "/assessments" });
                    }}
                    className="pointer-events-auto relative z-20 rounded-lg"
                  >
                    Start Assessment
                  </Button>
                </div>
              ) : (
                <div className="pointer-events-none relative z-10 mt-2 flex flex-wrap gap-1.5">
                  {topSkills.slice(0, 3).map((skill) => (
                    <span
                      key={skill}
                      className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-text"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </motion.article>
          </StaggerItem>
        </div>

        {/* Mobile Carousel Page Dots (<640px) */}
        <div
          className="mt-2.5 flex items-center justify-center gap-1.5 sm:hidden"
          role="tablist"
          aria-label="Stat cards pagination"
        >
          {[0, 1, 2, 3].map((dotIdx) => (
            <button
              key={dotIdx}
              type="button"
              role="tab"
              aria-selected={activeSlide === dotIdx}
              aria-label={`View stat card ${dotIdx + 1}`}
              onClick={() => scrollToSlide(dotIdx)}
              className={cn(
                "h-2 rounded-full transition-all duration-200 cursor-pointer",
                activeSlide === dotIdx ? "w-5 bg-primary" : "w-2 bg-border",
              )}
            />
          ))}
        </div>
      </div>
    </StaggerList>
  );
}
