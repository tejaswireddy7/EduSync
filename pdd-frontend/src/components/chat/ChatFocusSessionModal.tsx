import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  AwardFill,
  CheckCircleFill,
  Fire,
  LightningChargeFill,
  PauseFill,
  PlayFill,
  SendFill,
  Stopwatch,
  X,
} from "react-bootstrap-icons";
import { RotateCcw } from "lucide-react";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProgressRing } from "@/components/ui/progress";
import {
  AnimatedNumber,
  BadgeUnlockCard,
  triggerConfetti,
} from "@/components/motion";
import { PeerUser } from "./ChatTypes";

export function ChatFocusSessionModal({
  open,
  peer,
  userName,
  completedSessionsCount,
  onClose,
  onSendQuickNote,
  onCompleteSession,
}: {
  open: boolean;
  peer: PeerUser | null;
  userName: string;
  completedSessionsCount: number;
  onClose: () => void;
  onSendQuickNote: (text: string) => Promise<void>;
  onCompleteSession: (minutesStudied: number) => void;
}) {
  const { prefersReducedMotion, haptic } = usePreferences();
  const [durationMins, setDurationMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(true);
  const [stage, setStage] = useState<"focus" | "recap">("focus");
  const [quickMsg, setQuickMsg] = useState("");
  const [quickLog, setQuickLog] = useState<string[]>([]);
  const [elapsedMins, setElapsedMins] = useState(0);

  const isContrastTheme =
    typeof document !== "undefined" &&
    document.documentElement.getAttribute("data-theme") === "contrast";

  useEffect(() => {
    if (!open) return;
    setStage("focus");
    setDurationMins(25);
    setSecondsLeft(25 * 60);
    setRunning(true);
    setQuickLog([]);
    setElapsedMins(0);
  }, [open, peer?.id]);

  useEffect(() => {
    if (!open || stage !== "focus" || !running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          const mins = durationMins;
          setElapsedMins(mins);
          onCompleteSession(mins);
          setStage("recap");
          if (!prefersReducedMotion) {
            triggerConfetti({ reducedMotion: prefersReducedMotion, particleCount: 90 });
          }
          haptic("celebrate");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [open, stage, running, durationMins, onCompleteSession, prefersReducedMotion, haptic]);

  if (!open || !peer) return null;

  const totalSecs = durationMins * 60;
  const pct = totalSecs > 0 ? Math.round(((totalSecs - secondsLeft) / totalSecs) * 100) : 0;
  const mm = Math.floor(secondsLeft / 60);
  const ss = secondsLeft % 60;
  const clockText = `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;

  const finishEarly = () => {
    const studied = Math.max(1, Math.round((totalSecs - secondsLeft) / 60));
    setElapsedMins(studied);
    setRunning(false);
    onCompleteSession(studied);
    setStage("recap");
    if (!prefersReducedMotion) {
      triggerConfetti({ reducedMotion: prefersReducedMotion, particleCount: 60 });
    }
    haptic("success");
  };

  const handleQuickSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMsg.trim()) return;
    const t = quickMsg.trim();
    setQuickMsg("");
    setQuickLog((prev) => [...prev.slice(-4), t]);
    await onSendQuickNote(t);
  };

  const newSessionTotal = completedSessionsCount + 1;
  const unlockedBuddyBadge = newSessionTotal >= 5;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background text-text overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Shared focus session with ${peer.name}`}
    >
      {/* Subtle theme-token ambient glow (disabled in Contrast / reduced motion) */}
      {!prefersReducedMotion && !isContrastTheme && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              "radial-gradient(circle at 25% 25%, color-mix(in srgb, var(--primary) 26%, transparent), transparent 55%), radial-gradient(circle at 75% 75%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 55%)",
          }}
        />
      )}

      <header className="relative z-10 flex items-center justify-between border-b border-border bg-surface/90 px-4 py-3 sm:px-6 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <Stopwatch className="h-5 w-5 text-primary" aria-hidden="true" />
          <span className="font-display text-sm sm:text-base font-bold">
            Shared Focus Session
          </span>
          <Badge variant="success" size="sm">
            Study Together
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          aria-label="Exit focus session"
          className="h-10 w-10 p-0 rounded-xl"
        >
          <X className="h-5 w-5" />
        </Button>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-8 space-y-8">
        {stage === "focus" ? (
          <>
            {/* Avatars */}
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-center gap-1.5">
                <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-primary bg-primary/15 font-display text-base font-extrabold text-primary">
                  {userName.slice(0, 2).toUpperCase()}
                </div>
                <span className="text-xs font-semibold text-text">You</span>
              </div>
              <motion.span
                animate={prefersReducedMotion ? undefined : { scale: [1, 1.12, 1] }}
                transition={{ duration: 2.2, repeat: Infinity }}
                className="rounded-full border border-success/30 bg-success/15 px-3 py-1 text-[11px] font-bold text-success"
              >
                <Fire className="inline h-3 w-3 mr-1" />
                Both focusing
              </motion.span>
              <div className="flex flex-col items-center gap-1.5">
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-accent font-display text-base font-extrabold text-white"
                  style={{
                    background: `linear-gradient(135deg, ${peer.colors[0] || "var(--primary)"}, ${peer.colors[1] || "var(--accent)"})`,
                  }}
                >
                  {peer.initials}
                </div>
                <span className="text-xs font-semibold text-text">{peer.name}</span>
              </div>
            </div>

            {/* Large Pomodoro Ring */}
            <div className="relative flex items-center justify-center">
              <ProgressRing value={pct} size={220} strokeWidth={12} showValue={false} />
              <div className="absolute flex flex-col items-center">
                <span className="font-display text-4xl font-extrabold tracking-tight text-text tabular-nums">
                  {clockText}
                </span>
                <span className="text-xs text-text-muted mt-1">
                  {peer.currentCourse ? peer.currentCourse : `${peer.focusDomain} Deep Work`}
                </span>
              </div>
            </div>

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button
                size="lg"
                onClick={() => setRunning((r) => !r)}
                className="rounded-xl gap-2 min-w-[140px] min-h-[44px]"
              >
                {running ? <PauseFill className="h-4 w-4" /> : <PlayFill className="h-4 w-4" />}
                <span>{running ? "Pause" : "Resume"}</span>
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(durationMins * 60);
                }}
                className="rounded-xl gap-2 min-h-[44px]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset</span>
              </Button>
              <Button
                variant="success"
                size="lg"
                onClick={finishEarly}
                className="rounded-xl gap-2 min-h-[44px]"
              >
                <CheckCircleFill className="h-4 w-4" />
                <span>Finish & Recap</span>
              </Button>
            </div>

            {/* Quick Chat Strip */}
            <div className="w-full rounded-2xl border border-border bg-surface/90 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-text-muted">
                <span>Quick Study Chat</span>
                <span>Shared to thread</span>
              </div>
              {quickLog.length > 0 && (
                <div className="space-y-1">
                  {quickLog.map((line, i) => (
                    <p key={i} className="rounded-lg bg-surface-2 px-3 py-1.5 text-xs text-text">
                      <strong>You:</strong> {line}
                    </p>
                  ))}
                </div>
              )}
              <form onSubmit={handleQuickSend} className="flex items-center gap-2">
                <Input
                  value={quickMsg}
                  onChange={(e) => setQuickMsg(e.target.value)}
                  placeholder={`Send a quick note to ${peer.name}...`}
                  className="h-10 rounded-xl text-xs"
                />
                <Button type="submit" size="sm" className="h-10 rounded-xl px-3">
                  <SendFill className="h-3.5 w-3.5" />
                </Button>
              </form>
            </div>
          </>
        ) : (
          /* Recap Sheet */
          <motion.div
            initial={prefersReducedMotion ? false : { scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={SPRING_TOKENS.smooth}
            className="w-full rounded-[24px] border border-border bg-surface p-6 sm:p-8 shadow-md space-y-6 text-center"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-success/15 text-success">
              <CheckCircleFill className="h-8 w-8" />
            </div>
            <div>
              <Badge variant="success" size="sm">
                Session Complete
              </Badge>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-text">
                Great focus session with {peer.name}!
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Consistent deep-work sprints build real career momentum.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-border bg-surface-2/60 p-4">
                <span className="text-xs font-bold uppercase text-text-muted">
                  Minutes Studied
                </span>
                <p className="mt-1 font-display text-2xl font-extrabold text-text tabular-nums">
                  <AnimatedNumber value={elapsedMins} /> min
                </p>
              </div>
              <div className="rounded-2xl border border-primary/30 bg-primary/10 p-4">
                <span className="text-xs font-bold uppercase text-primary">
                  Co-Study Bonus
                </span>
                <p className="mt-1 font-display text-2xl font-extrabold text-primary inline-flex items-center gap-1 tabular-nums">
                  <LightningChargeFill className="h-4 w-4" />+
                  <AnimatedNumber value={elapsedMins * 10} /> XP
                </p>
              </div>
            </div>

            {unlockedBuddyBadge ? (
              <BadgeUnlockCard
                title="Study Buddies Badge Unlocked!"
                description={`You completed ${newSessionTotal} shared focus sessions. Keep building together!`}
                category="Milestone"
                icon={<AwardFill className="h-6 w-6" />}
              />
            ) : (
              <p className="text-xs text-text-muted">
                Progress to <strong>Study Buddies Badge</strong>: {newSessionTotal} of 5 shared sessions completed.
              </p>
            )}

            <Button size="lg" onClick={onClose} className="w-full rounded-xl min-h-[44px]">
              Back to Conversation
            </Button>
          </motion.div>
        )}
      </main>
    </div>
  );
}
