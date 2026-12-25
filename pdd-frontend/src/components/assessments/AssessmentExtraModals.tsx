import React, { useState } from "react";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar3,
  CheckCircleFill,
  Clock,
  PatchCheckFill,
  Share,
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { AssessmentQuestion, EnrichedAssessment } from "./AssessmentTypes";

// ============================================================================
// 1. EXTENSION REQUEST MODAL (Supportive recovery plan)
// ============================================================================
export function ExtensionRequestModal({
  assessment,
  open,
  onOpenChange,
  onSubmit,
}: {
  assessment: EnrichedAssessment | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSubmit: (assessmentId: string, reason: string, newDate: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [newDate, setNewDate] = useState(() => {
    const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });

  if (!assessment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Request Deadline Extension</DialogTitle>
          <DialogDescription>
            Send a brief extension request to your mentor for{" "}
            <strong className="text-text">{assessment.title}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Input
            type="date"
            label="Proposed new deadline"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
          />
          <div className="space-y-1.5">
            <label htmlFor="ext-reason" className="block text-xs font-semibold text-text">
              Note for mentor
            </label>
            <textarea
              id="ext-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly share your catch-up plan (e.g., finishing prerequisite lessons by Friday)..."
              className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              onSubmit(
                assessment.id,
                reason.trim() || "Catching up on study schedule",
                newDate,
              );
              toast.success("Extension request sent", {
                description: `Requested ${newDate} for ${assessment.title}`,
              });
              setReason("");
              onOpenChange(false);
            }}
          >
            Send Request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 2. REMIND ME MODAL
// ============================================================================
export function ReminderModal({
  assessment,
  open,
  onOpenChange,
  onSaveReminder,
}: {
  assessment: EnrichedAssessment | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSaveReminder: (assessment: EnrichedAssessment, remindAt: number, label: string) => void;
}) {
  const [customDate, setCustomDate] = useState(() => {
    const d = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });

  if (!assessment) return null;

  const presets = [
    {
      label: "Later today (+3 hrs)",
      at: Date.now() + 3 * 3600 * 1000,
    },
    {
      label: "Tomorrow morning (9:00 AM)",
      at: (() => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        d.setHours(9, 0, 0, 0);
        return d.getTime();
      })(),
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Set a Reminder</DialogTitle>
          <DialogDescription>
            Choose when to be nudged about <strong className="text-text">{assessment.title}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                onSaveReminder(assessment, p.at, p.label);
                onOpenChange(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-surface-2/60 p-3 text-left text-xs font-semibold text-text hover:border-primary/40 cursor-pointer"
            >
              <Clock className="h-4 w-4 text-primary" />
              <span>{p.label}</span>
            </button>
          ))}

          <div className="pt-2 border-t border-border space-y-2">
            <Input
              type="datetime-local"
              label="Custom date & time"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
            />
            <Button
              size="sm"
              className="w-full"
              onClick={() => {
                const ts = new Date(customDate).getTime();
                onSaveReminder(
                  assessment,
                  Number.isNaN(ts) ? Date.now() + 86400000 : ts,
                  new Date(customDate).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  }),
                );
                onOpenChange(false);
              }}
            >
              <Calendar3 className="h-3.5 w-3.5" />
              <span>Save custom reminder</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 3. MISTAKES FLASHCARD REVIEWER (3D Flip + SM-2-style Review)
// ============================================================================
export function MistakesFlashcardModal({
  open,
  onOpenChange,
  questions,
  selectedAnswers,
  topic,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  questions: AssessmentQuestion[];
  selectedAnswers: Record<number, number>;
  topic: string;
}) {
  const { prefersReducedMotion, haptic } = usePreferences();
  const wrongCards = questions.filter((q, idx) => selectedAnswers[idx] !== q.correctAnswer);
  const deck = wrongCards.length > 0 ? wrongCards : questions;

  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState<Set<number>>(new Set());

  const card = deck[index];

  const advance = (knewIt: boolean) => {
    haptic(knewIt ? "success" : "tap");
    if (knewIt) {
      setMastered((prev) => new Set(prev).add(index));
    }
    setFlipped(false);
    if (index < deck.length - 1) {
      setIndex((i) => i + 1);
    } else {
      toast.success("Flashcard deck complete!", {
        description: `${mastered.size + (knewIt ? 1 : 0)} of ${deck.length} reviewed`,
      });
      setIndex(0);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <Badge variant="subtle" size="sm">
              {topic} Flashcards
            </Badge>
            <span className="text-xs font-semibold text-text-muted tabular-nums">
              Card {index + 1} of {deck.length}
            </span>
          </div>
          <DialogTitle>Review Concepts</DialogTitle>
          <DialogDescription>Tap the card to flip between question and answer.</DialogDescription>
        </DialogHeader>

        {card ? (
          <div className="space-y-4">
            <motion.button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              animate={
                prefersReducedMotion ? undefined : { rotateY: flipped ? 180 : 0 }
              }
              transition={SPRING_TOKENS.smooth}
              style={{ transformStyle: "preserve-3d" }}
              className="relative flex min-h-[190px] w-full flex-col items-center justify-center rounded-2xl border border-border bg-surface-2/70 p-6 text-center shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div
                style={{
                  transform: !prefersReducedMotion && flipped ? "rotateY(180deg)" : undefined,
                }}
                className="space-y-2"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                  {flipped ? "Answer & Explanation" : "Question (Tap to flip)"}
                </span>
                <p className="font-display text-base font-bold text-text">
                  {flipped
                    ? card.options[card.correctAnswer] || "Review solution"
                    : card.question}
                </p>
                {flipped && card.explanation && (
                  <p className="text-xs text-text-muted">{card.explanation}</p>
                )}
              </div>
            </motion.button>

            <div className="flex items-center gap-2.5">
              <Button
                variant="outline"
                className="flex-1 rounded-xl gap-1.5"
                onClick={() => advance(false)}
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Review again</span>
              </Button>
              <Button
                variant="success"
                className="flex-1 rounded-xl gap-1.5"
                onClick={() => advance(true)}
              >
                <span>I know this</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-text-muted">No flashcards available.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 4. SHAREABLE RESULT CARD MODAL (LinkedIn + Verified Badge)
// ============================================================================
export function ShareResultCardModal({
  open,
  onOpenChange,
  assessment,
  userName,
  scorePct,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  assessment: EnrichedAssessment;
  userName: string;
  scorePct: number;
}) {
  const passed = scorePct >= 70;
  const shareUrl =
    typeof window !== "undefined" ? window.location.href : "https://edusync-black.vercel.app";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share Assessment Result</DialogTitle>
          <DialogDescription>
            Share your milestone or post verified credentials to LinkedIn.
          </DialogDescription>
        </DialogHeader>

        <div
          className="rounded-2xl border border-primary/30 p-5 space-y-4"
          style={{
            background:
              "linear-gradient(135deg, color-mix(in srgb, var(--primary) 16%, var(--surface)), color-mix(in srgb, var(--accent) 10%, var(--surface)))",
          }}
        >
          <div className="flex items-center justify-between">
            <span className="font-display text-xs font-extrabold uppercase tracking-wider text-primary">
              EduSync Verified Result
            </span>
            {passed && (
              <Badge variant="success" size="sm">
                <PatchCheckFill className="h-3 w-3" />
                Verified Skill
              </Badge>
            )}
          </div>

          <div>
            <p className="text-xs font-medium text-text-muted">{userName}</p>
            <h4 className="font-display text-lg font-bold text-text">{assessment.title}</h4>
            <p className="text-xs text-text-muted">
              {assessment.subject} · {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-border/70 pt-3">
            <div>
              <p className="text-[11px] text-text-muted">Score</p>
              <p className="font-display text-2xl font-extrabold text-text tabular-nums">
                {scorePct}%
              </p>
            </div>
            <div className="rounded-lg bg-white p-1.5 border border-border">
              <QRCodeSVG value={shareUrl} size={48} level="L" />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              navigator.clipboard?.writeText(
                `Completed "${assessment.title}" (${assessment.subject}) on EduSync with ${scorePct}%!`,
              );
              toast.success("Result summary copied");
            }}
            className="gap-1.5"
          >
            <Share className="h-3.5 w-3.5" />
            <span>Copy text</span>
          </Button>
          <Button
            onClick={() => {
              window.open(
                `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(`${assessment.subject}: ${assessment.title}`)}`,
                "_blank",
              );
            }}
            className="gap-1.5"
          >
            <CheckCircleFill className="h-3.5 w-3.5" />
            <span>Share to LinkedIn</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
