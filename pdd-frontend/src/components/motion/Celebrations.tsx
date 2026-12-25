import React, { useEffect } from "react";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import { Award, Flame, Sparkles, Trophy } from "lucide-react";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

export function triggerConfetti(options?: {
  reducedMotion?: boolean;
  particleCount?: number;
  spread?: number;
}) {
  if (options?.reducedMotion) return;
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  try {
    confetti({
      particleCount: options?.particleCount ?? 70,
      spread: options?.spread ?? 68,
      origin: { y: 0.65 },
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore canvas errors in headless tests
  }
}

export interface StreakFlameProps {
  streak: number;
  compact?: boolean;
  className?: string;
}

/**
 * Animated streak flame that grows and intensifies with streak length.
 */
export function StreakFlame({ streak, compact = false, className }: StreakFlameProps) {
  const { prefersReducedMotion, motionDisabled } = usePreferences();
  const tier =
    streak >= 14 ? "legendary" : streak >= 7 ? "blazing" : streak >= 3 ? "warm" : "ember";

  const scaleFactor =
    tier === "legendary" ? 1.18 : tier === "blazing" ? 1.1 : tier === "warm" ? 1.04 : 0.96;

  const tierColors = {
    ember: "from-amber-500/15 to-orange-500/15 text-warning border-warning/30",
    warm: "from-orange-500/20 to-rose-500/15 text-warning border-warning/40",
    blazing: "from-orange-500/25 to-red-500/25 text-danger border-danger/40",
    legendary: "from-primary/20 via-accent/20 to-warning/25 text-primary border-primary/40",
  }[tier];

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border bg-gradient-to-r font-semibold select-none",
        compact ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs",
        tierColors,
        className,
      )}
      title={`${streak} day streak`}
    >
      <motion.span
        animate={
          motionDisabled || prefersReducedMotion
            ? undefined
            : {
                scale: [scaleFactor, scaleFactor * 1.12, scaleFactor],
                rotate: streak >= 3 ? [-3, 3, -3] : 0,
              }
        }
        transition={
          motionDisabled || prefersReducedMotion
            ? undefined
            : {
                repeat: Infinity,
                duration: tier === "legendary" ? 1.5 : 2.1,
                ease: "easeInOut",
              }
        }
        className="inline-flex items-center justify-center origin-bottom"
      >
        <Flame className={cn(compact ? "h-3.5 w-3.5" : "h-4 w-4", "fill-current")} />
      </motion.span>
      <span className="tabular-nums font-bold">{streak}</span>
      {!compact && (
        <span className="hidden sm:inline font-medium opacity-90">
          {streak === 1 ? "day" : "days"}
        </span>
      )}
    </div>
  );
}

export interface BadgeUnlockCardProps {
  title: string;
  description: string;
  category?: string;
  icon?: React.ReactNode;
  className?: string;
}

/**
 * Badge-unlock celebration card with shine sweep + spring bounce.
 */
export function BadgeUnlockCard({
  title,
  description,
  category = "Achievement Unlocked",
  icon,
  className,
}: BadgeUnlockCardProps) {
  const { prefersReducedMotion, motionDisabled } = usePreferences();

  return (
    <motion.div
      initial={
        motionDisabled
          ? false
          : prefersReducedMotion
            ? { opacity: 0 }
            : { opacity: 0, scale: 0.88, y: 12 }
      }
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={SPRING_TOKENS.bouncy}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-primary/30 bg-surface p-4 shadow-md",
        className,
      )}
    >
      {/* Shine sweep */}
      {!prefersReducedMotion && !motionDisabled && (
        <motion.div
          aria-hidden="true"
          initial={{ x: "-120%" }}
          animate={{ x: "220%" }}
          transition={{ duration: 0.9, delay: 0.15, ease: "easeInOut" }}
          className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-primary/15 to-transparent"
        />
      )}

      <div className="relative flex items-center gap-3.5">
        <motion.div
          initial={motionDisabled || prefersReducedMotion ? false : { scale: 0.5, rotate: -14 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={SPRING_TOKENS.bouncy}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary shadow-xs"
        >
          {icon || <Award className="h-6 w-6" />}
        </motion.div>
        <div className="min-w-0 flex-1">
          <Badge variant="subtle" size="sm" className="mb-1">
            <Sparkles className="h-3 w-3" />
            {category}
          </Badge>
          <h4 className="font-display text-sm font-bold text-text truncate">{title}</h4>
          <p className="text-xs text-text-muted line-clamp-2">{description}</p>
        </div>
      </div>
    </motion.div>
  );
}

export interface LevelUpModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  level: number;
  title?: string;
  xpEarned: number;
  xpProgressPercent: number;
  nextLevelXp: number;
}

/**
 * Level-up celebration modal with animated XP bar and confetti burst.
 */
export function LevelUpModal({
  open,
  onOpenChange,
  level,
  title = "Career Builder",
  xpEarned,
  xpProgressPercent,
  nextLevelXp,
}: LevelUpModalProps) {
  const { prefersReducedMotion, haptic } = usePreferences();

  useEffect(() => {
    if (open) {
      haptic("celebrate");
      triggerConfetti({ reducedMotion: prefersReducedMotion, particleCount: 80 });
    }
  }, [open, prefersReducedMotion, haptic]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md text-center">
        <DialogHeader className="items-center text-center">
          <motion.div
            initial={prefersReducedMotion ? false : { scale: 0.6, rotate: -12 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={SPRING_TOKENS.bouncy}
            className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-glow"
          >
            <Trophy className="h-8 w-8" />
          </motion.div>
          <Badge variant="subtle" className="mb-1">
            Level {level} Reached
          </Badge>
          <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
          <DialogDescription>
            You gained <span className="font-semibold text-primary">+{xpEarned} XP</span> and
            unlocked the next tier of your learning roadmap.
          </DialogDescription>
        </DialogHeader>

        <div className="my-3 rounded-xl border border-border bg-surface-2/60 p-4 text-left space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-text">Level {level} Progress</span>
            <span className="text-primary tabular-nums">{xpProgressPercent}% to Level {level + 1}</span>
          </div>
          <Progress value={xpProgressPercent} size="lg" variant="default" />
          <p className="text-[11px] text-text-muted">
            Next milestone at {nextLevelXp.toLocaleString()} XP
          </p>
        </div>

        <DialogFooter className="sm:justify-center">
          <Button onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
            Keep Learning
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
