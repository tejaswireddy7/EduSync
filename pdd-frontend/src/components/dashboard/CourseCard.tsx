import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Clock,
  CodeSlash,
  Cpu,
  InfoCircle,
  JournalCheck,
  Layers,
  Phone,
  PlayFill,
  PlusLg,
  Server,
} from "react-bootstrap-icons";
import { DashboardCourseItem } from "@/lib/dashboard-helpers";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

function CourseDomainIcon({ domain, className }: { domain: string; className?: string }) {
  const lower = domain.toLowerCase();
  if (lower.includes("back") || lower.includes("sql") || lower.includes("node") || lower.includes("devops")) {
    return <Server className={className} aria-hidden="true" />;
  }
  if (lower.includes("mobile") || lower.includes("native") || lower.includes("cross")) {
    return <Phone className={className} aria-hidden="true" />;
  }
  if (lower.includes("ai") || lower.includes("python") || lower.includes("data")) {
    return <Cpu className={className} aria-hidden="true" />;
  }
  if (lower.includes("react") || lower.includes("js") || lower.includes("web") || lower.includes("front")) {
    return <CodeSlash className={className} aria-hidden="true" />;
  }
  return <Layers className={className} aria-hidden="true" />;
}

function LevelDots({ level }: { level: DashboardCourseItem["difficulty"] }) {
  const filled = level === "Advanced" ? 3 : level === "Intermediate" ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[1, 2, 3].map((dot) => (
        <span
          key={dot}
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            dot <= filled ? "bg-primary" : "border border-border bg-transparent",
          )}
        />
      ))}
    </span>
  );
}

export interface CourseCardProps {
  course: DashboardCourseItem;
  mode: "continue" | "recommended";
  onPrimaryAction: (course: DashboardCourseItem) => void;
  className?: string;
}

export function CourseCard({
  course,
  mode,
  onPrimaryAction,
  className,
}: CourseCardProps) {
  const { prefersReducedMotion } = usePreferences();
  const [reasonOpen, setReasonOpen] = useState(false);

  const isResume = mode === "continue" && course.progress > 0;
  const coverStyle: React.CSSProperties =
    course.domain.toLowerCase().includes("back") || course.domain.toLowerCase().includes("ai")
      ? {
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--accent) 16%, var(--surface-2)), color-mix(in srgb, var(--primary) 10%, var(--surface)))",
        }
      : {
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--primary) 16%, var(--surface-2)), color-mix(in srgb, var(--accent) 10%, var(--surface)))",
        };

  return (
    <motion.article
      whileHover={prefersReducedMotion ? undefined : { y: -2 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
      transition={SPRING_TOKENS.snappy}
      className={cn(
        "flex h-full min-w-[280px] sm:min-w-[300px] max-w-[340px] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xs transition-shadow hover:border-primary/40 hover:shadow-md snap-start shrink-0",
        className,
      )}
    >
      {/* Topic-Colored Gradient Strip + Bootstrap Icon (Zero blurred stock photos) */}
      <div
        style={coverStyle}
        className="flex h-20 items-center justify-between border-b border-border px-4"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-primary shadow-xs">
            <CourseDomainIcon domain={`${course.domain} ${course.subject}`} className="h-5 w-5" />
          </span>
          <span className="truncate text-xs font-bold uppercase tracking-wider text-text-muted">
            {course.subject}
          </span>
        </div>

        {mode === "recommended" && course.isEngineRecommended && course.reason && (
          <Tooltip open={reasonOpen} onOpenChange={setReasonOpen}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setReasonOpen((v) => !v);
                }}
                aria-label="Why this course was recommended"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-primary/30 bg-surface px-2 text-[10px] font-bold text-primary hover:bg-primary/10 cursor-pointer"
              >
                <InfoCircle className="h-3 w-3" aria-hidden="true" />
                <span>Why</span>
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-[240px] text-xs">
              {course.reason}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div className="space-y-2">
          <h3 className="font-display text-[15px] font-bold leading-snug text-text line-clamp-2 min-h-[42px]">
            {course.title}
          </h3>

          <div className="flex items-center gap-2 text-xs text-text-muted">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{course.time}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <LevelDots level={course.difficulty} />
              <span>{course.difficulty}</span>
            </span>
          </div>
        </div>

        {mode === "continue" ? (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-text-muted">
                Lesson {Math.max(1, course.completedLessons)} of {course.lessonCount}
              </span>
              <span className="text-primary tabular-nums">{course.progress}%</span>
            </div>
            <Progress value={course.progress} size="sm" />
          </div>
        ) : (
          <p className="text-xs text-text-muted line-clamp-2 min-h-[32px]">
            {course.reason || `Matches your ${course.domain} learning track.`}
          </p>
        )}

        <Button
          type="button"
          onClick={() => onPrimaryAction(course)}
          className="mt-auto w-full min-h-[42px] rounded-xl font-semibold gap-1.5"
        >
          {mode === "recommended" ? (
            <>
              <PlusLg className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Enroll</span>
            </>
          ) : isResume ? (
            <>
              <PlayFill className="h-4 w-4" aria-hidden="true" />
              <span>Resume</span>
            </>
          ) : (
            <>
              <JournalCheck className="h-4 w-4" aria-hidden="true" />
              <span>Start</span>
            </>
          )}
        </Button>
      </div>
    </motion.article>
  );
}

export function CourseCardSkeleton() {
  return (
    <div className="flex h-[272px] min-w-[280px] sm:min-w-[300px] flex-col overflow-hidden rounded-2xl border border-border bg-surface shrink-0">
      <Skeleton className="h-20 w-full rounded-none" />
      <div className="flex flex-1 flex-col justify-between p-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-3 w-32" />
        </div>
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>
    </div>
  );
}
