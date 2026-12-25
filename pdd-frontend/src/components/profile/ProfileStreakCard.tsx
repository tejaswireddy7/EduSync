import React from "react";
import { motion } from "framer-motion";
import { Check2, Snow } from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { StreakFlame } from "@/components/motion";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function ProfileStreakCard({
  streak,
  freezesAvailable,
  weekendPause,
  onToggleWeekendPause,
  readOnly = false,
}: {
  streak: number;
  freezesAvailable: number;
  weekendPause: boolean;
  onToggleWeekendPause: (val: boolean) => void;
  readOnly?: boolean;
}) {
  const { prefersReducedMotion } = usePreferences();

  // Map today's JS day (0=Sun..6=Sat) to Mon=0..Sun=6
  const jsDay = new Date().getDay();
  const todayIdx = jsDay === 0 ? 6 : jsDay - 1;

  // Derive which weekdays are done honestly from consecutive `streak`
  const dayStates = WEEK_DAYS.map((day, idx) => {
    const isToday = idx === todayIdx;
    const isWeekend = idx >= 5;
    const isDone =
      streak > 0 && idx <= todayIdx && todayIdx - idx < Math.min(streak, 7);
    const isPaused = weekendPause && isWeekend && !isDone;
    return { day, isToday, isDone, isPaused };
  });

  const nextMilestone = streak < 7 ? 7 : streak < 30 ? 30 : 100;
  const milestoneReward = nextMilestone === 7 ? 250 : nextMilestone === 30 ? 750 : 2000;
  const daysLeft = Math.max(0, nextMilestone - streak);
  const pct = Math.min(100, Math.round((streak / nextMilestone) * 100));

  const streakHeadline =
    streak === 0
      ? "Start your streak today"
      : streak === 1
        ? "1 day streak"
        : `${streak} days streak`;

  return (
    <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-text">Study streak</h3>
          <p className="mt-0.5 font-display text-xl font-extrabold text-text">
            {streakHeadline}
          </p>
        </div>

        <StreakFlame streak={streak} />
      </div>

      <p className="text-xs leading-relaxed text-text-muted">
        {streak > 0
          ? "Consistent short sessions add up fast. Even 10 minutes keeps your momentum alive."
          : "No pressure — open any lesson, quiz, or Resource Hub guide to log your first active day."}
      </p>

      {/* Mon - Sun Row of Circles */}
      <div className="grid grid-cols-7 gap-1.5" aria-label="Weekly streak progress">
        {dayStates.map((item) => (
          <div key={item.day} className="flex flex-col items-center gap-1.5">
            <motion.div
              initial={item.isDone && !prefersReducedMotion ? { scale: 0.7 } : false}
              animate={{ scale: 1 }}
              transition={SPRING_TOKENS.bouncy}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full border text-xs font-bold transition-colors",
                item.isDone
                  ? "border-success bg-success text-success-foreground shadow-xs"
                  : item.isToday
                    ? "border-primary border-dashed bg-primary/10 text-primary"
                    : item.isPaused
                      ? "border-border bg-surface-2 text-text-muted"
                      : "border-border bg-surface-2/60 text-text-muted",
              )}
              title={
                item.isDone
                  ? `${item.day}: Completed`
                  : item.isToday
                    ? `${item.day}: Today`
                    : item.isPaused
                      ? `${item.day}: Weekend pause`
                      : `${item.day}: Missed`
              }
            >
              {item.isDone ? (
                <Check2 className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
              ) : item.isPaused ? (
                <Snow className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <span>{item.day[0]}</span>
              )}
            </motion.div>
            <span
              className={cn(
                "text-[10px] font-semibold",
                item.isToday ? "text-primary" : "text-text-muted",
              )}
            >
              {item.day}
            </span>
          </div>
        ))}
      </div>

      {/* Milestone Progress */}
      <div className="space-y-1.5 rounded-xl border border-border bg-surface-2/50 p-3">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-text">
            {daysLeft === 0
              ? `${nextMilestone}-day milestone unlocked!`
              : `${daysLeft} ${daysLeft === 1 ? "day" : "days"} to ${nextMilestone}-day streak`}
          </span>
          <span className="text-primary tabular-nums">+{milestoneReward} XP</span>
        </div>
        <Progress value={pct} size="sm" />
      </div>

      {/* Streak Freeze + Weekend Pause */}
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-text">
                <Snow className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Streak freeze: {freezesAvailable}</span>
              </div>
            </TooltipTrigger>
            <TooltipContent className="max-w-[220px]">
              Protects your streak automatically if you miss a day.
            </TooltipContent>
          </Tooltip>

          <label className="flex items-center gap-2 text-xs font-medium text-text cursor-pointer">
            <span>Weekend pause</span>
            <Switch
              checked={weekendPause}
              onCheckedChange={onToggleWeekendPause}
              aria-label="Toggle weekend pause"
            />
          </label>
        </div>
      )}
    </div>
  );
}
