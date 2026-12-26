import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowLeft,
  ArrowRight,
  AwardFill,
  CheckCircleFill,
  Clock,
  CodeSlash,
  ExclamationTriangleFill,
  Flag,
  FlagFill,
  LightningChargeFill,
  PatchCheckFill,
  PlayFill,
  Share,
  ShieldCheck,
  Stars,
  Stopwatch,
  X,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { adaptiveApi } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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
import { Input } from "@/components/ui/input";
import { Progress, ProgressRing } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import {
  AnimatedNumber,
  BadgeUnlockCard,
  StreakFlame,
  triggerConfetti,
} from "@/components/motion";
import { DifficultyDots } from "./AssessmentCard";
import {
  addGapPlanToToday,
  AssessmentQuestion,
  EnrichedAssessment,
} from "./AssessmentTypes";

export type FlowStage = "lobby" | "quiz" | "results";
export type TimerMode = "standard" | "extra-time" | "no-timer";

/** Lightweight syntax highlighter for inline code snippets using CSS theme tokens */
function CodeSnippetBlock({ code }: { code: string }) {
  return (
    <pre className="overflow-x-auto rounded-2xl border border-border bg-surface-2 p-4 text-xs font-mono leading-relaxed text-text">
      <code>
        {code.split("\n").map((line, i) => (
          <div key={i} className="flex gap-3">
            <span className="select-none text-text-muted/60 w-5 text-right tabular-nums">
              {i + 1}
            </span>
            <span>{line}</span>
          </div>
        ))}
      </code>
    </pre>
  );
}

/** Extract code block if embedded inside ```...``` in question prompt */
function splitQuestionPrompt(raw: string): { text: string; snippet: string | null } {
  const match = raw.match(/```(?:\w+)?\n([\s\S]*?)```/);
  if (!match) return { text: raw, snippet: null };
  return {
    text: raw.replace(match[0], "").trim(),
    snippet: match[1].trim(),
  };
}

export function AssessmentFlowModal({
  assessment,
  open,
  initialStage,
  initialPracticeMode,
  isQuickPractice = false,
  allAssessments,
  accessibilityTimerMode,
  onAccessibilityTimerModeChange,
  userId,
  userName,
  userXp,
  userLevel,
  onClose,
  onSaveProgress,
  onSubmitSuccess,
  onOpenNextAssessment,
  onOpenMistakes,
  onOpenShare,
  onAddedToToday,
}: {
  assessment: EnrichedAssessment | null;
  open: boolean;
  initialStage: FlowStage;
  initialPracticeMode: boolean;
  isQuickPractice?: boolean;
  allAssessments: EnrichedAssessment[];
  accessibilityTimerMode: TimerMode;
  onAccessibilityTimerModeChange: (m: TimerMode) => void;
  userId?: string | null;
  userName: string;
  userXp: number;
  userLevel: number;
  onClose: () => void;
  onSaveProgress: (id: string, patch: Partial<EnrichedAssessment>) => void;
  onSubmitSuccess: (id: string, patch: Partial<EnrichedAssessment>) => Promise<void> | void;
  onOpenNextAssessment: (next: EnrichedAssessment) => void;
  onOpenMistakes: (a: EnrichedAssessment, answers: Record<number, number>) => void;
  onOpenShare: (a: EnrichedAssessment, pct: number) => void;
  onAddedToToday?: () => void;
}) {
  const { prefersReducedMotion, haptic } = usePreferences();

  const [stage, setStage] = useState<FlowStage>(initialStage);
  const [practiceMode, setPracticeMode] = useState<boolean>(initialPracticeMode);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [checklist, setChecklist] = useState({ connection: true, focus: true });

  // Quiz state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [direction, setDirection] = useState(1);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [flaggedIndices, setFlaggedIndices] = useState<Set<number>>(new Set());
  const [showReviewScreen, setShowReviewScreen] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [combo, setCombo] = useState(0);
  const [savedLabel, setSavedLabel] = useState<"idle" | "saving" | "saved">("idle");
  const [submitting, setSubmitting] = useState(false);

  // Project/Coding submission state
  const [githubUrl, setGithubUrl] = useState("");
  const [projectNotes, setProjectNotes] = useState("");
  const [attachedFileNames, setAttachedFileNames] = useState<string[]>([]);

  // Timer state (seconds)
  const baseSeconds = useMemo(() => {
    const mins = assessment?.estimatedMinutes ?? 15;
    const raw = mins * 60;
    return accessibilityTimerMode === "extra-time" ? Math.round(raw * 1.5) : raw;
  }, [assessment?.estimatedMinutes, accessibilityTimerMode]);

  const [secondsLeft, setSecondsLeft] = useState(baseSeconds);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const announcedMilestones = useRef<{ half: boolean; low: boolean }>({ half: false, low: false });
  const modalScrollRef = useRef<HTMLDivElement>(null);
  const questionHeadingRef = useRef<HTMLHeadingElement>(null);
  const [forceQuestionVisible, setForceQuestionVisible] = useState(false);

  // Reset scroll to the real container on open, stage change, review toggle, and every question change.
  useLayoutEffect(() => {
    if (!open) return;
    if (modalScrollRef.current) {
      modalScrollRef.current.scrollTop = 0;
      modalScrollRef.current.scrollTo?.({ top: 0, behavior: "instant" as ScrollBehavior });
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
  }, [open, stage, currentIdx, showReviewScreen, assessment?.id]);

  // Reset state whenever opened for a different assessment or initialStage
  useEffect(() => {
    if (!open || !assessment) return;
    setStage(initialStage);
    setPracticeMode(initialPracticeMode || isQuickPractice);
    setCountdown(null);
    setCurrentIdx(0);
    setDirection(1);
    setShowReviewScreen(false);
    setShowExitConfirm(false);
    setCombo(0);
    setSecondsLeft(baseSeconds);
    setElapsedSeconds(0);
    announcedMilestones.current = { half: false, low: false };

    const existingAnswers: Record<number, number> =
      assessment.responses?.selectedAnswers && typeof assessment.responses.selectedAnswers === "object"
        ? assessment.responses.selectedAnswers
        : typeof assessment.responses === "object" &&
            assessment.responses &&
            !Array.isArray(assessment.responses) &&
            !assessment.responses.files
          ? assessment.responses
          : {};
    setSelectedAnswers(existingAnswers);
    setGithubUrl(assessment.responses?.githubUrl || "");
    setProjectNotes(assessment.responses?.note || "");
    setAttachedFileNames(Array.isArray(assessment.responses?.files) ? assessment.responses.files : []);
  }, [open, assessment?.id, initialStage, initialPracticeMode, isQuickPractice, baseSeconds]);

  // Countdown 3 -> 2 -> 1
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      setStage("quiz");
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 650);
    return () => {
      window.clearTimeout(timer);
    };
  }, [countdown]);

  // Active quiz timer
  useEffect(() => {
    if (!open || stage !== "quiz") return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((e) => e + 1);
      if (practiceMode || accessibilityTimerMode === "no-timer") return;
      setSecondsLeft((prev) => {
        const next = Math.max(0, prev - 1);
        const pctLeft = baseSeconds > 0 ? next / baseSeconds : 1;
        if (!announcedMilestones.current.half && pctLeft <= 0.5 && pctLeft > 0.2) {
          announcedMilestones.current.half = true;
          setLiveAnnouncement("Half of your assessment time remaining.");
        } else if (!announcedMilestones.current.low && pctLeft <= 0.2 && next > 0) {
          announcedMilestones.current.low = true;
          setLiveAnnouncement("20 percent of assessment time remaining.");
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [open, stage, practiceMode, accessibilityTimerMode, baseSeconds]);

  const questions: AssessmentQuestion[] = assessment?.questions || [];
  const hasQuizQuestions = questions.length > 0 && !assessment?.isProjectSubmission;
  const activeQuestion = questions[currentIdx];

  // Move focus cleanly to the question heading & ensure visibility failsafe after 400ms
  useEffect(() => {
    if (!open || stage !== "quiz" || showReviewScreen) return;
    setForceQuestionVisible(false);
    if (questions.length > 0) {
      setLiveAnnouncement(`Question ${currentIdx + 1} of ${questions.length}`);
    }
    const focusTimer = window.setTimeout(() => {
      questionHeadingRef.current?.focus({ preventScroll: true });
    }, 30);
    const failSafeTimer = window.setTimeout(() => {
      setForceQuestionVisible(true);
    }, 400);
    return () => {
      window.clearTimeout(focusTimer);
      window.clearTimeout(failSafeTimer);
    };
  }, [open, stage, showReviewScreen, currentIdx, questions.length]);

  const handleSelectOption = useCallback(
    (optIdx: number) => {
      if (!assessment) return;
      haptic("tap");
      setSelectedAnswers((prev) => {
        const next = { ...prev, [currentIdx]: optIdx };
        if (practiceMode && activeQuestion) {
          setCombo((c) => (optIdx === activeQuestion.correctAnswer ? c + 1 : 0));
        }
        // Autosave progress
        if (!isQuickPractice && assessment.status !== "submitted") {
          setSavedLabel("saving");
          const answeredCount = Object.keys(next).length;
          const pctProgress = questions.length > 0 ? Math.round((answeredCount / questions.length) * 90) : 50;
          onSaveProgress(assessment.id, {
            progress: Math.max(assessment.progress || 0, pctProgress),
            status: "in-progress",
            responses: { ...(assessment.responses || {}), selectedAnswers: next },
          });
          window.setTimeout(() => setSavedLabel("saved"), 280);
        } else {
          setSavedLabel("saved");
        }
        return next;
      });
    },
    [
      assessment,
      currentIdx,
      practiceMode,
      activeQuestion,
      isQuickPractice,
      questions.length,
      onSaveProgress,
      haptic,
    ],
  );

  // Keyboard shortcuts during quiz (1-4, Arrows, Enter, F)
  useEffect(() => {
    if (!open || stage !== "quiz" || showReviewScreen || !hasQuizQuestions || showExitConfirm) return;
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

      if (["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (activeQuestion && idx < activeQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(idx);
        }
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (currentIdx < questions.length - 1) {
          setDirection(1);
          setCurrentIdx((i) => i + 1);
        } else {
          setShowReviewScreen(true);
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (currentIdx > 0) {
          setDirection(-1);
          setCurrentIdx((i) => i - 1);
        }
      } else if (e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFlaggedIndices((prev) => {
          const next = new Set(prev);
          if (next.has(currentIdx)) next.delete(currentIdx);
          else next.add(currentIdx);
          return next;
        });
      } else if (e.key === "Enter" && selectedAnswers[currentIdx] !== undefined) {
        e.preventDefault();
        if (currentIdx < questions.length - 1) {
          setDirection(1);
          setCurrentIdx((i) => i + 1);
        } else {
          setShowReviewScreen(true);
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [
    open,
    stage,
    showReviewScreen,
    hasQuizQuestions,
    showExitConfirm,
    activeQuestion,
    currentIdx,
    questions.length,
    selectedAnswers,
    handleSelectOption,
  ]);

  const computeResults = useCallback(() => {
    if (!assessment) {
      return { correct: 0, total: 0, pct: 0, xpEarned: 0, topicBars: [] as { topic: string; score: number }[] };
    }
    if (assessment.isProjectSubmission) {
      const pct = typeof assessment.score === "number" ? assessment.score : 85;
      const xpEarned = practiceMode || isQuickPractice ? 0 : assessment.recoverableXp ?? 800;
      return {
        correct: 1,
        total: 1,
        pct,
        xpEarned,
        topicBars: [{ topic: assessment.subject, score: pct }],
      };
    }

    let correct = 0;
    const topicBuckets: Record<string, { ok: number; total: number }> = {};
    questions.forEach((q, idx) => {
      const t = q.topic || assessment.subject;
      if (!topicBuckets[t]) topicBuckets[t] = { ok: 0, total: 0 };
      topicBuckets[t].total += 1;
      if (selectedAnswers[idx] === q.correctAnswer) {
        correct += 1;
        topicBuckets[t].ok += 1;
      }
    });

    const total = Math.max(1, questions.length);
    const pct = Math.round((correct / total) * 100);
    const xpEarned = practiceMode || isQuickPractice ? 0 : assessment.recoverableXp ?? 800;
    const topicBars = Object.entries(topicBuckets).map(([topic, val]) => ({
      topic,
      score: Math.round((val.ok / val.total) * 100),
    }));

    return { correct, total, pct, xpEarned, topicBars };
  }, [assessment, questions, selectedAnswers, practiceMode, isQuickPractice]);

  const results = useMemo(() => computeResults(), [computeResults]);

  const handleSubmitFinal = async () => {
    if (!assessment) return;
    setSubmitting(true);
    try {
      if (assessment.isProjectSubmission) {
        if (!githubUrl.trim() && attachedFileNames.length === 0) {
          toast.error("Add a repository link or file first");
          setSubmitting(false);
          return;
        }
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.access_token) {
          try {
            await adaptiveApi.evaluateAbility(session.access_token, assessment.subject, [
              { question_id: assessment.id, is_correct: true },
            ]);
          } catch {
            // Preserve smooth fallback if AI eval offline
          }
        }
        if (!practiceMode && !isQuickPractice) {
          await onSubmitSuccess(assessment.id, {
            progress: 100,
            status: "submitted",
            score: 85,
            responses: {
              githubUrl: githubUrl.trim(),
              note: projectNotes.trim(),
              files: attachedFileNames,
              submittedAt: new Date().toISOString(),
            },
          });
        }
      } else {
        let correct = 0;
        const formatted = questions.map((q, idx) => {
          const isCorrect = selectedAnswers[idx] === q.correctAnswer;
          if (isCorrect) correct++;
          return {
            question_id: idx.toString(),
            is_correct: isCorrect,
          };
        });
        const pct = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 100;

        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!practiceMode && !isQuickPractice && session?.access_token) {
          try {
            await adaptiveApi.evaluateAbility(session.access_token, assessment.subject, formatted);
          } catch {
            // Non-blocking fallback
          }
        }

        if (!practiceMode && !isQuickPractice) {
          await onSubmitSuccess(assessment.id, {
            progress: 100,
            status: "submitted",
            score: pct,
            responses: {
              selectedAnswers,
              submittedAt: new Date().toISOString(),
              timeTakenSeconds: elapsedSeconds,
            },
          });
        }
        if (pct >= 70 && !prefersReducedMotion) {
          triggerConfetti({
            reducedMotion: prefersReducedMotion,
            particleCount: pct >= 85 ? 105 : 65,
            spread: pct >= 85 ? 80 : 60,
          });
        }
      }
      haptic("success");
      setShowReviewScreen(false);
      setStage("results");
    } finally {
      setSubmitting(false);
    }
  };

  const nextRecommended = useMemo(() => {
    if (!assessment) return null;
    return (
      allAssessments.find((a) => a.id !== assessment.id && a.status !== "submitted") || null
    );
  }, [allAssessments, assessment]);

  if (!open || !assessment) return null;

  const timerPctLeft = baseSeconds > 0 ? Math.round((secondsLeft / baseSeconds) * 100) : 100;
  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div
      ref={modalScrollRef}
      className="fixed inset-0 z-50 flex flex-col bg-background text-text overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`${assessment.title} workspace`}
    >
      {/* Screen-reader live region for timer & score milestones */}
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (stage === "quiz" && !isQuickPractice) setShowExitConfirm(true);
              else onClose();
            }}
            aria-label="Exit assessment"
            className="h-10 w-10 p-0 rounded-xl shrink-0"
          >
            <X className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate font-display text-sm sm:text-base font-bold text-text">
                {assessment.title}
              </span>
              {(practiceMode || isQuickPractice) && (
                <Badge variant="subtle" size="sm">
                  Practice Mode
                </Badge>
              )}
            </div>
            <p className="text-xs text-text-muted truncate">
              {assessment.subject} • <DifficultyDots difficulty={assessment.difficulty} />
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {stage === "quiz" && hasQuizQuestions && (
            <>
              {savedLabel === "saved" && (
                <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-success">
                  <CheckCircleFill className="h-3 w-3" />
                  Saved
                </span>
              )}
              {!practiceMode && accessibilityTimerMode !== "no-timer" ? (
                <div className="flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3 py-1">
                  <ProgressRing
                    value={timerPctLeft}
                    size={22}
                    strokeWidth={3}
                    showValue={false}
                  />
                  <span
                    className={cn(
                      "text-xs font-bold tabular-nums",
                      timerPctLeft <= 20 ? "text-warning" : "text-text",
                    )}
                  >
                    {formatClock(secondsLeft)}
                  </span>
                </div>
              ) : (
                <Badge variant="subtle" size="sm">
                  Untimed
                </Badge>
              )}
            </>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
        {/* ================================================================ */}
        {/* STAGE 1: ASSESSMENT LOBBY (Step 5) */}
        {/* ================================================================ */}
        {stage === "lobby" && (
          <div className="space-y-6">
            <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default" size="sm">
                    {assessment.type}
                  </Badge>
                  <Badge variant="outline" size="sm">
                    {assessment.subject}
                  </Badge>
                  {assessment.skills.slice(0, 3).map((sk) => (
                    <Badge key={sk} variant="subtle" size="sm">
                      {sk}
                    </Badge>
                  ))}
                </div>
                <span className="text-xs font-semibold text-text-muted">
                  Due {assessment.formattedDueDate}
                </span>
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-text">
                  {assessment.title}
                </h1>
                <p className="text-sm text-text-muted">
                  {assessment.isLate
                    ? "Late submissions stay supportive: complete this to earn 50% XP and boost your Career Fit Score."
                    : "Take your time, read carefully, and unlock verified skill proficiency."}
                </p>
              </div>

              {/* Meta tiles (honest values only) */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {assessment.questionCount !== null && (
                  <div className="rounded-2xl border border-border bg-surface-2/60 p-3.5">
                    <span className="text-[11px] font-bold uppercase text-text-muted">Questions</span>
                    <p className="mt-1 font-display text-lg font-extrabold text-text">
                      {assessment.questionCount}
                    </p>
                  </div>
                )}
                {assessment.estimatedMinutes !== null && (
                  <div className="rounded-2xl border border-border bg-surface-2/60 p-3.5">
                    <span className="text-[11px] font-bold uppercase text-text-muted">Time Limit</span>
                    <p className="mt-1 font-display text-lg font-extrabold text-text">
                      {accessibilityTimerMode === "no-timer"
                        ? "Untimed"
                        : accessibilityTimerMode === "extra-time"
                          ? `${Math.round(assessment.estimatedMinutes * 1.5)} min`
                          : `${assessment.estimatedMinutes} min`}
                    </p>
                  </div>
                )}
                <div className="rounded-2xl border border-border bg-surface-2/60 p-3.5">
                  <span className="text-[11px] font-bold uppercase text-text-muted">Attempts</span>
                  <p className="mt-1 font-display text-lg font-extrabold text-text">Flexible</p>
                </div>
                {assessment.recoverableXp !== null && (
                  <div className="rounded-2xl border border-primary/30 bg-primary/10 p-3.5">
                    <span className="text-[11px] font-bold uppercase text-primary">XP Reward</span>
                    <p className="mt-1 font-display text-lg font-extrabold text-primary inline-flex items-center gap-1">
                      <LightningChargeFill className="h-4 w-4" />+{assessment.recoverableXp}
                    </p>
                  </div>
                )}
              </div>

              {/* Bonus conditions & tips */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-border bg-surface-2/40 p-4 space-y-2">
                  <h2 className="font-display text-sm font-bold text-text flex items-center gap-1.5">
                    <Stars className="h-4 w-4 text-primary" />
                    Bonus & Tips
                  </h2>
                  <ul className="space-y-1.5 text-xs text-text-muted">
                    <li>• Score 80%+ to unlock a Gold Mastery badge & Career Fit boost</li>
                    <li>• Finish comfortably — autosave preserves progress if you step away</li>
                    {assessment.isLate && (
                      <li className="text-warning font-semibold">
                        • Late submissions earn 50% XP (+{assessment.recoverableXp} XP)
                      </li>
                    )}
                  </ul>
                </div>

                <div className="rounded-2xl border border-border bg-surface-2/40 p-4 space-y-2.5">
                  <h2 className="font-display text-sm font-bold text-text flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-success" />
                    Readiness & Accessibility
                  </h2>
                  <label className="flex items-center justify-between text-xs text-text cursor-pointer">
                    <span>Practice mode (unscored, instant feedback)</span>
                    <Switch checked={practiceMode} onCheckedChange={setPracticeMode} />
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-text-muted mr-1">Timer:</span>
                    {(
                      [
                        { id: "standard", label: "Standard" },
                        { id: "extra-time", label: "1.5x Extra Time" },
                        { id: "no-timer", label: "No Timer" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onAccessibilityTimerModeChange(m.id)}
                        className={cn(
                          "rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                          accessibilityTimerMode === m.id
                            ? "border-primary bg-primary/15 text-primary"
                            : "border-border bg-surface text-text-muted hover:text-text",
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-4 text-[11px] text-text-muted pt-1">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checklist.connection}
                        onChange={(e) => setChecklist((c) => ({ ...c, connection: e.target.checked }))}
                        className="accent-[var(--primary)]"
                      />
                      Stable connection
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checklist.focus}
                        onChange={(e) => setChecklist((c) => ({ ...c, focus: e.target.checked }))}
                        className="accent-[var(--primary)]"
                      />
                      Distractions minimized
                    </label>
                  </div>
                </div>
              </div>

              {/* Start CTA with 3-2-1 Countdown */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                <Button variant="outline" onClick={onClose} className="rounded-xl min-h-[44px]">
                  Back to Assessments
                </Button>
                <Button
                  size="lg"
                  disabled={countdown !== null}
                  onClick={() => {
                    haptic("tap");
                    if (prefersReducedMotion) setStage("quiz");
                    else setCountdown(3);
                  }}
                  className="rounded-xl gap-2 min-w-[180px] min-h-[48px] font-bold"
                >
                  {countdown !== null ? (
                    <motion.span
                      key={countdown}
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1.15, opacity: 1 }}
                      transition={SPRING_TOKENS.bouncy}
                      className="font-display text-lg font-extrabold"
                    >
                      Starting in {countdown}...
                    </motion.span>
                  ) : (
                    <>
                      <PlayFill className="h-4 w-4" />
                      <span>
                        {practiceMode
                          ? "Start Practice"
                          : assessment.progress > 0
                            ? "Resume Assessment"
                            : "Start Assessment"}
                      </span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* STAGE 2: QUIZ OR PROJECT WORKSPACE (Step 6) */}
        {/* ================================================================ */}
        {stage === "quiz" && (
          <div className="space-y-6">
            {hasQuizQuestions && !showReviewScreen && activeQuestion ? (
              <>
                {/* Slim Progress + Stepper Dots */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-text-muted">
                    <span>
                      Question {currentIdx + 1} of {questions.length}
                    </span>
                    <div className="flex items-center gap-3">
                      {practiceMode && combo >= 2 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-bold text-warning">
                          <StreakFlame streak={combo} />
                          Combo x{combo} • {combo >= 4 ? "On fire!" : "Nice streak!"}
                        </span>
                      )}
                      <span>
                        {Object.keys(selectedAnswers).length}/{questions.length} answered
                      </span>
                    </div>
                  </div>
                  <Progress
                    value={Math.round(((currentIdx + 1) / questions.length) * 100)}
                    className="h-2"
                  />
                  {/* Stepper Dots */}
                  <div className="flex flex-wrap items-center gap-1.5" role="navigation" aria-label="Question navigator">
                    {questions.map((_, idx) => {
                      const answered = selectedAnswers[idx] !== undefined;
                      const flagged = flaggedIndices.has(idx);
                      const isCurrent = idx === currentIdx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setDirection(idx > currentIdx ? 1 : -1);
                            setCurrentIdx(idx);
                          }}
                          aria-label={`Question ${idx + 1}${answered ? ", answered" : ""}${flagged ? ", flagged" : ""}`}
                          className={cn(
                            "h-8 min-w-[32px] rounded-lg border text-xs font-bold transition-all cursor-pointer",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            isCurrent
                              ? "border-primary bg-primary text-primary-foreground"
                              : flagged
                                ? "border-warning bg-warning/15 text-warning"
                                : answered
                                  ? "border-success/40 bg-success/15 text-success"
                                  : "border-border bg-surface text-text-muted hover:border-primary/40",
                          )}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Animated Question Viewport (visible-start transition, zero AnimatePresence wait lock) */}
                <motion.div
                  key={currentIdx}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0.9 }
                      : { opacity: 0.65, x: direction * 18 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  transition={prefersReducedMotion ? { duration: 0 } : SPRING_TOKENS.smooth}
                  style={
                    forceQuestionVisible || prefersReducedMotion
                      ? { opacity: 1, transform: "none" }
                      : undefined
                  }
                  className="rounded-[24px] border border-border bg-surface p-5 sm:p-7 shadow-sm space-y-5"
                >
                    {(() => {
                      const { text, snippet } = splitQuestionPrompt(activeQuestion.question);
                      const code = activeQuestion.codeSnippet || snippet;
                      return (
                        <>
                          <div className="flex items-start justify-between gap-3">
                            <h2
                              ref={questionHeadingRef}
                              tabIndex={-1}
                              className="font-display text-lg sm:text-xl font-bold text-text leading-snug outline-none focus-visible:ring-2 focus-visible:ring-primary/50 rounded-lg"
                            >
                              {text}
                            </h2>
                            <Button
                              variant={flaggedIndices.has(currentIdx) ? "secondary" : "ghost"}
                              size="sm"
                              onClick={() => {
                                setFlaggedIndices((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(currentIdx)) next.delete(currentIdx);
                                  else next.add(currentIdx);
                                  return next;
                                });
                              }}
                              aria-label="Flag question for review"
                              className={cn(
                                "shrink-0 rounded-xl gap-1.5",
                                flaggedIndices.has(currentIdx) &&
                                  "border-warning/40 bg-warning/15 text-warning",
                              )}
                            >
                              {flaggedIndices.has(currentIdx) ? (
                                <FlagFill className="h-3.5 w-3.5" />
                              ) : (
                                <Flag className="h-3.5 w-3.5" />
                              )}
                              <span className="hidden sm:inline">
                                {flaggedIndices.has(currentIdx) ? "Flagged" : "Flag"}
                              </span>
                            </Button>
                          </div>
                          {code && <CodeSnippetBlock code={code} />}
                        </>
                      );
                    })()}

                    {/* Answer Options */}
                    <div className="space-y-3" role="radiogroup" aria-label="Answer options">
                      {activeQuestion.options.map((opt, oIdx) => {
                        const isSelected = selectedAnswers[currentIdx] === oIdx;
                        const isCorrect = oIdx === activeQuestion.correctAnswer;
                        const revealPractice = practiceMode && selectedAnswers[currentIdx] !== undefined;

                        return (
                          <motion.button
                            key={oIdx}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            whileTap={prefersReducedMotion ? undefined : { scale: 0.99 }}
                            onClick={() => handleSelectOption(oIdx)}
                            className={cn(
                              "flex min-h-[54px] w-full items-center gap-3.5 rounded-2xl border p-4 text-left text-sm transition-all cursor-pointer",
                              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              revealPractice && isCorrect
                                ? "border-success bg-success/12 text-text"
                                : revealPractice && isSelected && !isCorrect
                                  ? "border-warning bg-warning/12 text-text"
                                  : isSelected
                                    ? "border-primary bg-primary/12 text-text ring-1 ring-primary/30"
                                    : "border-border bg-surface-2/40 text-text hover:border-primary/40 hover:bg-surface-2",
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold",
                                isSelected
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border bg-surface text-text-muted",
                              )}
                            >
                              {oIdx + 1}
                            </span>
                            <span className="flex-1 font-medium">{opt}</span>
                            {revealPractice && isCorrect && (
                              <CheckCircleFill className="h-4 w-4 text-success shrink-0" />
                            )}
                          </motion.button>
                        );
                      })}
                    </div>

                    {practiceMode &&
                      selectedAnswers[currentIdx] !== undefined &&
                      activeQuestion.explanation && (
                        <div className="rounded-xl border border-primary/25 bg-primary/5 p-3.5 text-xs text-text">
                          <strong className="text-primary">Explanation: </strong>
                          {activeQuestion.explanation}
                        </div>
                      )}

                    <p className="text-[11px] text-text-muted hidden sm:block">
                      Shortcuts: Press <kbd className="rounded border border-border px-1">1–4</kbd> to answer,{" "}
                      <kbd className="rounded border border-border px-1">F</kbd> to flag,{" "}
                      <kbd className="rounded border border-border px-1">←/→</kbd> or{" "}
                      <kbd className="rounded border border-border px-1">Enter</kbd> to navigate.
                    </p>
                  </motion.div>

                {/* Navigation Footer */}
                <div className="flex items-center justify-between gap-3">
                  <Button
                    variant="outline"
                    disabled={currentIdx === 0}
                    onClick={() => {
                      setDirection(-1);
                      setCurrentIdx((i) => Math.max(0, i - 1));
                    }}
                    className="rounded-xl gap-2 min-h-[44px]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Previous</span>
                  </Button>

                  <div className="flex items-center gap-2.5">
                    {currentIdx < questions.length - 1 ? (
                      <Button
                        onClick={() => {
                          setDirection(1);
                          setCurrentIdx((i) => i + 1);
                        }}
                        className="rounded-xl gap-2 min-h-[44px]"
                      >
                        <span>Next question</span>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button
                        variant="success"
                        onClick={() => setShowReviewScreen(true)}
                        className="rounded-xl gap-2 min-h-[44px]"
                      >
                        <span>Review & Submit</span>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </>
            ) : hasQuizQuestions && showReviewScreen ? (
              /* Pre-Submit Review Screen */
              <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8 space-y-6">
                <div className="space-y-1">
                  <Badge variant="default" size="sm">
                    Final Check
                  </Badge>
                  <h2 className="font-display text-xl font-extrabold text-text">
                    Review before submitting
                  </h2>
                  <p className="text-sm text-text-muted">
                    Click any question number to jump back and revise your answer.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-2xl border border-success/30 bg-success/10 p-3">
                    <p className="font-display text-xl font-extrabold text-success">
                      {Object.keys(selectedAnswers).length}
                    </p>
                    <span className="text-xs font-semibold text-text-muted">Answered</span>
                  </div>
                  <div className="rounded-2xl border border-warning/30 bg-warning/10 p-3">
                    <p className="font-display text-xl font-extrabold text-warning">
                      {flaggedIndices.size}
                    </p>
                    <span className="text-xs font-semibold text-text-muted">Flagged</span>
                  </div>
                  <div className="rounded-2xl border border-border bg-surface-2 p-3">
                    <p className="font-display text-xl font-extrabold text-text">
                      {Math.max(0, questions.length - Object.keys(selectedAnswers).length)}
                    </p>
                    <span className="text-xs font-semibold text-text-muted">Unanswered</span>
                  </div>
                </div>

                <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
                  {questions.map((_, idx) => {
                    const answered = selectedAnswers[idx] !== undefined;
                    const flagged = flaggedIndices.has(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setShowReviewScreen(false);
                          setCurrentIdx(idx);
                        }}
                        className={cn(
                          "flex h-11 items-center justify-center rounded-xl border text-sm font-bold cursor-pointer",
                          flagged
                            ? "border-warning bg-warning/15 text-warning"
                            : answered
                              ? "border-success/40 bg-success/15 text-success"
                              : "border-border bg-surface-2 text-text-muted",
                        )}
                      >
                        {idx + 1}
                        {flagged && <FlagFill className="ml-1 h-2.5 w-2.5" />}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
                  <Button
                    variant="outline"
                    onClick={() => setShowReviewScreen(false)}
                    className="rounded-xl min-h-[44px]"
                  >
                    Back to questions
                  </Button>
                  <Button
                    size="lg"
                    disabled={submitting}
                    onClick={handleSubmitFinal}
                    className="rounded-xl gap-2 min-h-[44px]"
                  >
                    <CheckCircleFill className="h-4 w-4" />
                    <span>
                      {submitting
                        ? "Submitting..."
                        : practiceMode
                          ? "Finish Practice"
                          : "Submit Assessment"}
                    </span>
                  </Button>
                </div>
              </div>
            ) : (
              /* Project / Coding / Lab Submission Workspace */
              <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2">
                  <CodeSlash className="h-5 w-5 text-primary" />
                  <h2 className="font-display text-xl font-extrabold text-text">
                    Submit Project Deliverable
                  </h2>
                </div>
                <p className="text-sm text-text-muted">
                  Share your GitHub repository or attach build artifacts for mentor and adaptive evaluation.
                </p>

                <Input
                  label="GitHub Repository or Live Demo URL"
                  placeholder="https://github.com/username/project"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                />

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text">
                    Attach Files (optional)
                  </label>
                  <input
                    type="file"
                    multiple
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []).map((f) => f.name);
                      setAttachedFileNames(files);
                    }}
                    className="block w-full rounded-xl border border-border bg-surface-2 p-2.5 text-xs text-text"
                  />
                  {attachedFileNames.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {attachedFileNames.map((fn) => (
                        <Badge key={fn} variant="subtle" size="sm">
                          {fn}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-text">
                    Architecture & Reflection Notes
                  </label>
                  <textarea
                    rows={4}
                    value={projectNotes}
                    onChange={(e) => setProjectNotes(e.target.value)}
                    placeholder="Summarize your approach, tradeoffs, and what you learned..."
                    className="w-full rounded-xl border border-border bg-surface-2/60 p-3 text-sm text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <Button variant="outline" onClick={onClose} className="rounded-xl min-h-[44px]">
                    Cancel
                  </Button>
                  <Button
                    disabled={submitting}
                    onClick={handleSubmitFinal}
                    className="rounded-xl gap-2 min-h-[44px]"
                  >
                    <CheckCircleFill className="h-4 w-4" />
                    <span>{submitting ? "Evaluating..." : "Submit Deliverable"}</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* STAGE 3: RESULTS SCREEN (Step 7) */}
        {/* ================================================================ */}
        {stage === "results" && (
          <div className="space-y-6">
            <div className="rounded-[24px] border border-border bg-surface p-6 sm:p-8 shadow-sm">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-5">
                  <ProgressRing
                    value={results.pct}
                    size={96}
                    strokeWidth={8}
                    label={`${results.pct}%`}
                  />
                  <div className="space-y-1.5">
                    <Badge variant={results.pct >= 70 ? "success" : "warning"} size="sm">
                      {practiceMode || isQuickPractice
                        ? "Practice Complete"
                        : results.pct >= 70
                          ? "Assessment Passed"
                          : "Great Start — Keep Leveling Up"}
                    </Badge>
                    <h2 className="font-display text-2xl font-extrabold text-text">
                      {results.pct >= 80
                        ? "Outstanding mastery!"
                        : results.pct >= 70
                          ? "Solid performance!"
                          : "Great start — here’s how to level up"}
                    </h2>
                    <p className="text-xs text-text-muted">
                      {!assessment.isProjectSubmission
                        ? `${results.correct} of ${results.total} correct`
                        : "Deliverable recorded"}{" "}
                      • Time taken: {formatClock(elapsedSeconds)}
                    </p>
                  </div>
                </div>

                {/* XP & Level Gain */}
                <div className="rounded-2xl border border-primary/25 bg-primary/8 p-4 min-w-[220px] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-primary">XP Earned</span>
                    <span className="inline-flex items-center gap-1 font-display text-lg font-extrabold text-primary">
                      <LightningChargeFill className="h-4 w-4" />+
                      <AnimatedNumber value={results.xpEarned} />
                    </span>
                  </div>
                  <div className="text-[11px] text-text-muted">
                    Level {userLevel} progress: {(userXp + results.xpEarned).toLocaleString()} XP total
                  </div>
                  <Progress
                    value={Math.min(100, (((userXp + results.xpEarned) % 5000) / 5000) * 100)}
                    className="h-1.5"
                  />
                </div>
              </div>

              {/* Action Buttons + Fix Your Gaps */}
              <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-border pt-5">
                {!assessment.isProjectSubmission && questions.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={() => onOpenMistakes(assessment, selectedAnswers)}
                    className="rounded-xl gap-2 min-h-[44px]"
                  >
                    <Stars className="h-4 w-4 text-primary" />
                    <span>Review mistakes as flashcards</span>
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    addGapPlanToToday(
                      userId,
                      assessment.title,
                      results.topicBars.filter((t) => t.score < 80).map((t) => t.topic),
                    );
                    toast.success("Added 'Fix your gaps' plan to Today!", {
                      description: "15-min review added to your daily plan.",
                    });
                    onAddedToToday?.();
                  }}
                  className="rounded-xl gap-2 min-h-[44px]"
                >
                  <CheckCircleFill className="h-4 w-4 text-success" />
                  <span>Add ‘Fix your gaps’ to Today</span>
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedAnswers({});
                    setCurrentIdx(0);
                    setShowReviewScreen(false);
                    setStage("lobby");
                  }}
                  className="rounded-xl min-h-[44px]"
                >
                  Retake
                </Button>
                <Button
                  variant="outline"
                  onClick={() => onOpenShare(assessment, results.pct)}
                  className="rounded-xl gap-2 min-h-[44px]"
                >
                  <Share className="h-4 w-4" />
                  <span>Share result</span>
                </Button>
                {nextRecommended && (
                  <Button
                    onClick={() => onOpenNextAssessment(nextRecommended)}
                    className="rounded-xl gap-2 min-h-[44px] ml-auto"
                  >
                    <span>Next assessment</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            {/* Badge Unlock Moment */}
            {results.pct >= 80 && !practiceMode && !isQuickPractice && (
              <BadgeUnlockCard
                title={`${assessment.subject} Gold Proficiency Unlocked`}
                description="Your verified badge now appears on your Career Profile and shareable cards."
                category="Skill Verified"
                icon={<PatchCheckFill className="h-6 w-6" />}
                className="border-primary/30 bg-primary/8 p-5"
              />
            )}

            {/* Topic Breakdown Recharts */}
            {results.topicBars.length > 0 && (
              <div className="rounded-[24px] border border-border bg-surface p-6 space-y-3">
                <h3 className="font-display text-base font-bold text-text">
                  Breakdown by Topic
                </h3>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={results.topicBars} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
                      <XAxis dataKey="topic" tick={{ fill: "var(--text-muted)", fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: "var(--text-muted)", fontSize: 12 }} />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "var(--surface)",
                          borderColor: "var(--border)",
                          borderRadius: 12,
                          color: "var(--text)",
                        }}
                      />
                      <Bar dataKey="score" fill="var(--primary)" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Per-Question Accordion */}
            {!assessment.isProjectSubmission && questions.length > 0 && (
              <div className="rounded-[24px] border border-border bg-surface p-6 space-y-3">
                <h3 className="font-display text-base font-bold text-text">
                  Question-by-Question Review
                </h3>
                <Accordion type="multiple" className="w-full">
                  {questions.map((q, idx) => {
                    const userChoice = selectedAnswers[idx];
                    const isRight = userChoice === q.correctAnswer;
                    return (
                      <AccordionItem key={idx} value={`q-${idx}`}>
                        <AccordionTrigger className="text-left text-sm font-semibold">
                          <span className="flex items-center gap-2.5 pr-4">
                            <Badge variant={isRight ? "success" : "warning"} size="sm">
                              {isRight ? "Correct" : "Review"}
                            </Badge>
                            <span className="line-clamp-1">
                              Q{idx + 1}. {q.question}
                            </span>
                          </span>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-2 text-xs">
                          <p className="text-text-muted">
                            <strong>Your answer:</strong>{" "}
                            {userChoice !== undefined ? q.options[userChoice] : "Not answered"}
                          </p>
                          <p className="text-success font-semibold">
                            <strong>Correct answer:</strong> {q.options[q.correctAnswer]}
                          </p>
                          {q.explanation && (
                            <p className="rounded-xl bg-surface-2 p-3 text-text">
                              {q.explanation}
                            </p>
                          )}
                        </AccordionContent>
                      </AccordionItem>
                    );
                  })}
                </Accordion>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Exit Confirmation Dialog preserving progress */}
      <Dialog open={showExitConfirm} onOpenChange={setShowExitConfirm}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ExclamationTriangleFill className="h-4 w-4 text-warning" />
              Save & Exit Assessment?
            </DialogTitle>
            <DialogDescription>
              Your answers so far are preserved automatically so you can continue right where you left off.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowExitConfirm(false)}>
              Stay here
            </Button>
            <Button
              onClick={() => {
                setShowExitConfirm(false);
                onClose();
              }}
            >
              Save & Exit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
