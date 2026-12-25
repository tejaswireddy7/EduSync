import React, { useEffect } from "react";
import { motion } from "framer-motion";
import {
  CheckCircleFill,
  Circle,
  ClipboardCheckFill,
  CollectionFill,
  Fire,
  LightningChargeFill,
  Stars,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { AnimatedNumber, StaggerItem, StaggerList, triggerConfetti } from "@/components/motion";
import { ProgressRing } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import { ProfileExtensionState } from "./ProfileTypes";

export interface StrengthStep {
  id: string;
  label: string;
  done: boolean;
  onAction: () => void;
}

export function ProfileStatsStrip({
  xp,
  streak,
  assessmentsPassed,
  resourcesCompleted,
}: {
  xp: number;
  streak: number;
  assessmentsPassed: number;
  resourcesCompleted: number;
}) {
  const tiles = [
    {
      label: "Total XP",
      value: xp,
      suffix: "",
      sub: xp > 0 ? "Active progression" : "Complete a lesson",
      icon: <LightningChargeFill className="h-4 w-4" aria-hidden="true" />,
      tone: "primary",
    },
    {
      label: streak === 1 ? "Day streak" : "Day streak",
      value: streak,
      suffix: "",
      sub: streak === 1 ? "1 day streak" : streak > 0 ? `${streak} days active` : "Start today",
      icon: <Fire className="h-4 w-4" aria-hidden="true" />,
      tone: "warning",
    },
    {
      label: "Assessments passed",
      value: assessmentsPassed,
      suffix: "",
      sub: assessmentsPassed > 0 ? "Verified scores" : "None submitted yet",
      icon: <ClipboardCheckFill className="h-4 w-4" aria-hidden="true" />,
      tone: "success",
    },
    {
      label: "Resources completed",
      value: resourcesCompleted,
      suffix: "",
      sub: resourcesCompleted > 0 ? "From Resource Hub" : "Mark items completed",
      icon: <CollectionFill className="h-4 w-4" aria-hidden="true" />,
      tone: "accent",
    },
  ] as const;

  return (
    <StaggerList className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {tiles.map((t) => (
        <StaggerItem key={t.label}>
          <div className="flex h-full flex-col justify-between rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-text-muted">{t.label}</span>
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                style={{
                  background: `linear-gradient(135deg, color-mix(in srgb, var(--${t.tone}) 18%, transparent), transparent)`,
                  borderColor: `color-mix(in srgb, var(--${t.tone}) 30%, transparent)`,
                  color: `var(--${t.tone})`,
                }}
              >
                {t.icon}
              </span>
            </div>
            <div className="mt-2">
              <p className="font-display text-2xl font-extrabold text-text tabular-nums">
                <AnimatedNumber value={t.value} suffix={t.suffix} />
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-text-muted">{t.sub}</p>
            </div>
          </div>
        </StaggerItem>
      ))}
    </StaggerList>
  );
}

export function ProfileStrengthCard({
  ext,
  assessmentsPassed,
  onMarkCelebrated,
  onActionAddPhoto,
  onActionBio,
  onActionGithub,
  onActionSkills,
  onActionProject,
  onActionAssessment,
}: {
  ext: ProfileExtensionState;
  assessmentsPassed: number;
  onMarkCelebrated: () => void;
  onActionAddPhoto: () => void;
  onActionBio: () => void;
  onActionGithub: () => void;
  onActionSkills: () => void;
  onActionProject: () => void;
  onActionAssessment: () => void;
}) {
  const { prefersReducedMotion, haptic } = usePreferences();

  const steps: StrengthStep[] = [
    {
      id: "photo",
      label: "Add profile photo",
      done: Boolean(ext.avatarDataUrl),
      onAction: onActionAddPhoto,
    },
    {
      id: "bio",
      label: "Write a bio",
      done: ext.bio.trim().length >= 10,
      onAction: onActionBio,
    },
    {
      id: "github",
      label: "Link GitHub",
      done: Boolean(ext.links.github?.trim()),
      onAction: onActionGithub,
    },
    {
      id: "skills",
      label: "Add 3 skills",
      done: ext.skills.length >= 3,
      onAction: onActionSkills,
    },
    {
      id: "project",
      label: "Add a project",
      done: ext.projects.length >= 1,
      onAction: onActionProject,
    },
    {
      id: "assessment",
      label: "Complete an assessment",
      done: assessmentsPassed >= 1,
      onAction: onActionAssessment,
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const pct = Math.round((completedCount / steps.length) * 100);

  useEffect(() => {
    if (pct === 100 && !ext.strengthCelebrated) {
      haptic("celebrate");
      triggerConfetti({ reducedMotion: prefersReducedMotion, particleCount: 70 });
      toast.success("100% Profile Strength!", {
        description: "Your profile is ready for recruiters and mentors.",
      });
      onMarkCelebrated();
    }
  }, [pct, ext.strengthCelebrated, haptic, prefersReducedMotion, onMarkCelebrated]);

  return (
    <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <ProgressRing
            value={pct}
            size={72}
            strokeWidth={6}
            label="Profile strength"
          />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-bold text-text">Profile strength</h2>
              {pct === 100 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                  <Stars className="h-3 w-3" /> All-Star
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-text-muted">
              {completedCount} of {steps.length} milestones complete — stronger profiles stand out
              to hiring teams.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 md:flex-1 md:max-w-2xl">
          {steps.map((step) => (
            <button
              key={step.id}
              type="button"
              onClick={step.onAction}
              className={cn(
                "flex h-10 items-center gap-2 rounded-xl border px-3 text-left text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                step.done
                  ? "border-success/30 bg-success/10 text-text"
                  : "border-border bg-surface-2/60 text-text-muted hover:border-primary/40 hover:text-text",
              )}
            >
              {step.done ? (
                <motion.span
                  initial={prefersReducedMotion ? false : { scale: 0.5 }}
                  animate={{ scale: 1 }}
                  transition={SPRING_TOKENS.bouncy}
                  className="inline-flex text-success shrink-0"
                >
                  <CheckCircleFill className="h-4 w-4" aria-hidden="true" />
                </motion.span>
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-text-muted" aria-hidden="true" />
              )}
              <span className={cn("truncate", step.done && "line-through opacity-80")}>
                {step.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
