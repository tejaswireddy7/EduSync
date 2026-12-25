import React, { useState } from "react";
import { motion } from "framer-motion";
import { useDrag } from "@use-gesture/react";
import {
  AwardFill,
  Calendar3,
  CheckCircleFill,
  ChevronDown,
  Clock,
  CodeSlash,
  FileEarmarkText,
  LightningChargeFill,
  Mortarboard,
  PlayFill,
  QuestionCircleFill,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress, ProgressRing } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  EnrichedAssessment,
  MasteryTier,
} from "./AssessmentTypes";

export function AssessmentTypeIcon({
  type,
  className,
}: {
  type: EnrichedAssessment["type"];
  className?: string;
}) {
  switch (type) {
    case "Coding":
      return <CodeSlash className={className} aria-hidden="true" />;
    case "Lab":
    case "Exam":
      return <Mortarboard className={className} aria-hidden="true" />;
    case "Project":
      return <FileEarmarkText className={className} aria-hidden="true" />;
    case "Essay":
    case "Quiz":
    default:
      return <QuestionCircleFill className={className} aria-hidden="true" />;
  }
}

export function DifficultyDots({ difficulty }: { difficulty: string }) {
  const filled = difficulty === "Advanced" ? 3 : difficulty === "Intermediate" ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Difficulty ${difficulty}`}>
      {[1, 2, 3].map((dot) => (
        <span
          key={dot}
          className={cn(
            "h-2 w-2 rounded-full",
            dot <= filled ? "bg-primary" : "border border-border bg-transparent",
          )}
        />
      ))}
      <span className="ml-0.5">{difficulty}</span>
    </span>
  );
}

export function MasteryBadge({ tier }: { tier: MasteryTier }) {
  if (tier === "None") return null;
  const styles: Record<Exclude<MasteryTier, "None">, string> = {
    Bronze: "border-warning/40 bg-warning/15 text-warning",
    Silver: "border-border bg-surface-2 text-text",
    Gold: "border-primary/40 bg-primary/15 text-primary",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold",
        styles[tier],
      )}
    >
      <AwardFill className="h-2.5 w-2.5" aria-hidden="true" />
      {tier}
    </span>
  );
}

export interface AssessmentCardProps {
  assessment: EnrichedAssessment;
  masteryTier?: MasteryTier;
  reminderLabel?: string;
  extensionRequested?: boolean;
  onOpenLobby: (a: EnrichedAssessment, practice?: boolean) => void;
  onReviewResults: (a: EnrichedAssessment) => void;
  onReviewMistakes: (a: EnrichedAssessment) => void;
  onRequestExtension: (a: EnrichedAssessment) => void;
  onRemindMe: (a: EnrichedAssessment) => void;
}

export function AssessmentCard({
  assessment,
  masteryTier = "None",
  reminderLabel,
  extensionRequested,
  onOpenLobby,
  onReviewResults,
  onReviewMistakes,
  onRequestExtension,
  onRemindMe,
}: AssessmentCardProps) {
  const { prefersReducedMotion, haptic } = usePreferences();
  const [swipeX, setSwipeX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);

  const isSubmitted = assessment.status === "submitted";
  const isInProgress = assessment.status === "in-progress" || (!isSubmitted && assessment.progress > 0);
  const isLate = assessment.isLate;

  const toneVar = isLate
    ? "var(--warning)"
    : isSubmitted
      ? "var(--success)"
      : "var(--primary)";

  const bindSwipe = useDrag(
    ({ active, movement: [mx], velocity: [vx], direction: [dx], event }) => {
      const pointerType = (event as PointerEvent | undefined)?.pointerType;
      if (pointerType && pointerType === "mouse") return;
      if (active) {
        setIsSwiping(true);
        setSwipeX(Math.max(-120, Math.min(120, mx * 0.85)));
      } else {
        setIsSwiping(false);
        const goRight = mx > 72 || (vx > 0.45 && dx > 0 && mx > 28);
        const goLeft = mx < -72 || (vx > 0.45 && dx < 0 && mx < -28);
        setSwipeX(0);
        if (goRight) {
          haptic("success");
          if (isSubmitted) onReviewResults(assessment);
          else onOpenLobby(assessment, false);
        } else if (goLeft) {
          haptic("tap");
          onRemindMe(assessment);
        }
      }
    },
    { axis: "x", filterTaps: true, pointer: { touch: true } },
  );

  const primaryLabel = isSubmitted
    ? "Review results"
    : isInProgress
      ? "Continue"
      : "Start";

  return (
    <div className="relative h-full w-full min-w-0 overflow-hidden rounded-[20px]">
      {swipeX !== 0 && (
        <div
          aria-hidden="true"
          style={{ opacity: Math.min(1, Math.abs(swipeX) / 60) }}
          className={cn(
            "absolute inset-0 flex items-center justify-between px-5 rounded-[20px]",
            swipeX > 0
              ? "bg-success text-success-foreground"
              : "bg-warning text-warning-foreground",
          )}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-bold">
            <PlayFill className="h-4 w-4" />
            {isSubmitted ? "Review" : "Start"}
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold">
            <Clock className="h-4 w-4" />
            Remind me
          </span>
        </div>
      )}

      <div {...(bindSwipe() as any)} className="h-full touch-pan-y">
        <motion.article
          whileHover={prefersReducedMotion ? undefined : { y: -2 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
          transition={SPRING_TOKENS.snappy}
          onClick={() => {
            if (isSubmitted) onReviewResults(assessment);
            else onOpenLobby(assessment, false);
          }}
          className={cn(
            "flex h-full w-full min-w-0 flex-col justify-between gap-4 rounded-[20px] border bg-surface p-5 text-text shadow-sm transition-all hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isLate
              ? "border-warning/45 hover:border-warning"
              : isSubmitted
                ? "border-success/30 hover:border-success/60"
                : "border-border hover:border-primary/45",
          )}
          style={{ x: isSwiping ? swipeX : 0 }}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            {/* LEFT + CENTER */}
            <div className="flex min-w-0 flex-1 items-start gap-3.5">
              {/* Type Icon in Gradient Container */}
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border shadow-xs"
                style={{
                  background: `linear-gradient(135deg, color-mix(in srgb, ${toneVar} 20%, var(--surface)), color-mix(in srgb, ${toneVar} 6%, var(--surface-2)))`,
                  borderColor: `color-mix(in srgb, ${toneVar} 34%, var(--border))`,
                  color: toneVar,
                }}
              >
                <AssessmentTypeIcon type={assessment.type} className="h-5 w-5" />
              </span>

              <div className="min-w-0 flex-1 space-y-2">
                {/* Chips row */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="subtle" size="sm">
                    {assessment.subject}
                  </Badge>
                  <MasteryBadge tier={masteryTier} />
                  {isLate && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning/15 px-2 py-0.5 text-[10px] font-bold text-warning">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      Catch up and earn XP
                    </span>
                  )}
                  {reminderLabel && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-text-muted">
                      Reminder: {reminderLabel}
                    </span>
                  )}
                  {extensionRequested && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      Extension requested
                    </span>
                  )}
                </div>

                {/* Title */}
                <h3 className="font-display text-base font-bold leading-snug text-text line-clamp-2">
                  {assessment.title}
                </h3>

                {/* Meta row (Difficulty dots, real question count, real time estimate, due date WITH YEAR + relative) */}
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-text-muted">
                  <span className="font-medium text-text">
                    <DifficultyDots difficulty={assessment.difficulty} />
                  </span>

                  {assessment.questionCount !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{assessment.questionCount} questions</span>
                    </>
                  )}

                  {assessment.estimatedMinutes !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">~{assessment.estimatedMinutes} min</span>
                    </>
                  )}

                  <span aria-hidden="true">·</span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 tabular-nums",
                      isLate ? "font-semibold text-warning" : "",
                    )}
                  >
                    <Calendar3 className="h-3 w-3" aria-hidden="true" />
                    <span>{assessment.formattedDueDate}</span>
                    {assessment.relativeDueLabel && (
                      <span className="opacity-85">({assessment.relativeDueLabel})</span>
                    )}
                  </span>
                </div>

                {/* Progress bar ONLY when started (in progress, not submitted) */}
                {isInProgress && assessment.progress > 0 && !isSubmitted && (
                  <div className="max-w-xs space-y-1 pt-0.5">
                    <div className="flex justify-between text-[10px] font-semibold text-text-muted">
                      <span>In progress</span>
                      <span className="tabular-nums">{assessment.progress}%</span>
                    </div>
                    <Progress value={assessment.progress} size="sm" />
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Reward / Score Ring + Actions */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex shrink-0 flex-row sm:flex-col items-center sm:items-end justify-between gap-2.5 border-t sm:border-t-0 pt-3 sm:pt-0 border-border"
            >
              {isSubmitted ? (
                <div className="flex items-center gap-2.5">
                  {assessment.realScore ? (
                    <div className="flex items-center gap-2">
                      <ProgressRing
                        value={assessment.realScore.pct}
                        size={48}
                        strokeWidth={4}
                        label={`Score ${assessment.realScore.pct}%`}
                      />
                      <div className="text-left sm:text-right">
                        <p className="text-xs font-bold text-text tabular-nums">
                          {assessment.realScore.correct}/{assessment.realScore.total}
                        </p>
                        {!assessment.isProjectSubmission && (
                          <button
                            type="button"
                            onClick={() => onReviewMistakes(assessment)}
                            className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                          >
                            Review mistakes
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <Badge variant="success" size="sm">
                      <CheckCircleFill className="h-3 w-3" />
                      Submitted
                    </Badge>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {assessment.recoverableXp !== null && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary tabular-nums">
                      <LightningChargeFill className="h-3 w-3" aria-hidden="true" />
                      +{assessment.recoverableXp} XP
                    </span>
                  )}
                  <Badge
                    variant={isLate ? "warning" : isInProgress ? "subtle" : "secondary"}
                    size="sm"
                  >
                    {isLate ? "Due passed" : isInProgress ? "In progress" : "Open"}
                  </Badge>
                </div>
              )}

              {/* Primary + Secondary / Recovery Plan Actions */}
              <div className="flex items-center gap-2">
                {isLate && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-11 sm:h-9 rounded-xl gap-1 border-warning/40 text-warning hover:bg-warning/10"
                      >
                        <span>Recovery plan</span>
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => onOpenLobby(assessment, false)}>
                        <PlayFill className="h-3.5 w-3.5 text-primary" />
                        <span>Start now (+{assessment.recoverableXp} XP)</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onRequestExtension(assessment)}>
                        <Clock className="h-3.5 w-3.5 text-warning" />
                        <span>Ask for an extension</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onOpenLobby(assessment, true)}>
                        <QuestionCircleFill className="h-3.5 w-3.5 text-accent" />
                        <span>Practice first (unscored)</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}

                {isSubmitted && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onOpenLobby(assessment, true)}
                    className="h-11 sm:h-9 rounded-xl"
                  >
                    Retake
                  </Button>
                )}

                <Button
                  size="sm"
                  variant={isSubmitted ? "secondary" : "default"}
                  onClick={() => {
                    if (isSubmitted) onReviewResults(assessment);
                    else onOpenLobby(assessment, false);
                  }}
                  className="h-11 sm:h-9 rounded-xl gap-1.5"
                >
                  {!isSubmitted && <PlayFill className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{primaryLabel}</span>
                </Button>
              </div>
            </div>
          </div>
        </motion.article>
      </div>
    </div>
  );
}

export function AssessmentCardSkeleton() {
  return (
    <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5 flex-1">
          <Skeleton className="h-12 w-12 rounded-2xl shrink-0" />
          <div className="flex-1 space-y-2.5">
            <div className="flex gap-2">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-3.5 w-56" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-20 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
