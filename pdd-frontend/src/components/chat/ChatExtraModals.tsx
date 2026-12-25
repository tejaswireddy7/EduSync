import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart,
  CheckCircleFill,
  ExclamationTriangleFill,
  Fire,
  LightningChargeFill,
  ShieldCheck,
  TrophyFill,
} from "react-bootstrap-icons";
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
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import {
  ChatConversation,
  ChatPrivacySettings,
  PeerUser,
  StudyCardPayload,
} from "./ChatTypes";

// ============================================================================
// 1. COMPOSER TOOL MODAL (Create Study Cards cleanly)
// ============================================================================
export function ChatComposeStudyCardModal({
  tool,
  open,
  peerName,
  userName,
  focusDomain,
  onOpenChange,
  onSendCard,
}: {
  tool: "resource" | "quiz-challenge" | "flashcards" | "code" | "session-invite" | null;
  open: boolean;
  peerName: string;
  userName: string;
  focusDomain: string;
  onOpenChange: (o: boolean) => void;
  onSendCard: (card: StudyCardPayload) => Promise<void>;
}) {
  // Resource fields
  const [resTitle, setResTitle] = useState("React Official Docs — Managing State");
  const [resSource, setResSource] = useState("react.dev");
  const [resUrl, setResUrl] = useState("https://react.dev/learn/managing-state");

  // Code fields
  const [codeLang, setCodeLang] = useState("typescript");
  const [codeFilename, setCodeFilename] = useState("useDebounce.ts");
  const [codeBody, setCodeBody] = useState(
    `export function useDebounce<T>(value: T, delay = 250) {\n  // Keep UI responsive during typing\n  return value;\n}`,
  );

  // Quiz Challenge fields
  const [quizTitle, setQuizTitle] = useState(`${focusDomain} Quick Sprint`);

  // Flashcards fields
  const [deckTitle, setDeckTitle] = useState(`${focusDomain} Core Concepts`);
  const [cardFront, setCardFront] = useState("When should state live in a shared parent?");
  const [cardBack, setCardBack] = useState(
    "When two or more sibling components need synchronized state updates.",
  );

  // Session invite fields
  const [sessionTopic, setSessionTopic] = useState(`${focusDomain} Study Sprint`);
  const [sessionWhen, setSessionWhen] = useState("Today at 7:00 PM");
  const [sessionMins, setSessionMins] = useState("25");

  if (!tool) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tool === "resource") {
      if (!resTitle.trim() || !resUrl.trim()) return;
      await onSendCard({
        kind: "resource",
        title: resTitle.trim(),
        source: resSource.trim() || "Study Resource",
        resourceType: "Docs",
        url: resUrl.trim(),
      });
    } else if (tool === "code") {
      if (!codeBody.trim()) return;
      await onSendCard({
        kind: "code",
        language: codeLang.trim() || "typescript",
        filename: codeFilename.trim() || undefined,
        code: codeBody,
      });
    } else if (tool === "quiz-challenge") {
      await onSendCard({
        kind: "quiz-challenge",
        challengeId: `quiz_${Date.now()}`,
        title: quizTitle.trim() || `${focusDomain} Quick Sprint`,
        subject: focusDomain,
        challengerName: userName,
        challengerScore: 100,
        questions: [
          {
            question: "Which hook avoids stale closures when updating state from an earlier value?",
            options: [
              "Functional updater callback",
              "Direct variable mutation",
              "Document query selector",
              "Global window timeout",
            ],
            correctAnswer: 0,
          },
          {
            question: "Why use key props cleanly when rendering lists?",
            options: [
              "To bypass CSS specificity",
              "So reconciliation preserves component state per item",
              "To reload the DOM tree on every tick",
              "For network compression",
            ],
            correctAnswer: 1,
          },
          {
            question: "Which layout constraint stops flex text from overflowing its container?",
            options: ["overflow: visible", "min-width: 0", "z-index: 99", "float: left"],
            correctAnswer: 1,
          },
        ],
      });
    } else if (tool === "flashcards") {
      await onSendCard({
        kind: "flashcards",
        title: deckTitle.trim() || `${focusDomain} Flashcards`,
        topic: focusDomain,
        cards: [
          { front: cardFront.trim(), back: cardBack.trim() },
          {
            front: "What does aria-live='polite' help screen readers do?",
            back: "Announce dynamic UI status updates once the user finishes their current action.",
          },
        ],
      });
    } else if (tool === "session-invite") {
      await onSendCard({
        kind: "session-invite",
        inviteId: `inv_${Date.now()}`,
        topic: sessionTopic.trim() || "Focus Sprint",
        dateTime: sessionWhen.trim() || "Today",
        durationMinutes: Math.max(10, Number(sessionMins) || 25),
      });
    }
    onOpenChange(false);
  };

  const titles: Record<NonNullable<typeof tool>, string> = {
    resource: "Share Study Resource Card",
    "quiz-challenge": `Challenge ${peerName} to a Quiz`,
    flashcards: "Share Flashcard Deck",
    code: "Share Code Snippet (Shiki)",
    "session-invite": "Send Study Session Invite",
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{titles[tool]}</DialogTitle>
          <DialogDescription>
            Creates a rich interactive study card inside your thread with {peerName}.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          {tool === "resource" && (
            <>
              <Input label="Title" value={resTitle} onChange={(e) => setResTitle(e.target.value)} required />
              <Input label="Source" value={resSource} onChange={(e) => setResSource(e.target.value)} />
              <Input label="URL" value={resUrl} onChange={(e) => setResUrl(e.target.value)} required />
            </>
          )}

          {tool === "code" && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Input label="Language" value={codeLang} onChange={(e) => setCodeLang(e.target.value)} />
                <Input label="Filename" value={codeFilename} onChange={(e) => setCodeFilename(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-text">Code</label>
                <textarea
                  rows={5}
                  value={codeBody}
                  onChange={(e) => setCodeBody(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface-2 p-2.5 font-mono text-xs text-text focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </>
          )}

          {tool === "quiz-challenge" && (
            <Input
              label="Challenge Title"
              value={quizTitle}
              onChange={(e) => setQuizTitle(e.target.value)}
              required
            />
          )}

          {tool === "flashcards" && (
            <>
              <Input label="Deck Title" value={deckTitle} onChange={(e) => setDeckTitle(e.target.value)} />
              <Input label="Card 1 Front (Question)" value={cardFront} onChange={(e) => setCardFront(e.target.value)} />
              <Input label="Card 1 Back (Answer)" value={cardBack} onChange={(e) => setCardBack(e.target.value)} />
            </>
          )}

          {tool === "session-invite" && (
            <>
              <Input label="Study Topic" value={sessionTopic} onChange={(e) => setSessionTopic(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <Input label="Date & Time" value={sessionWhen} onChange={(e) => setSessionWhen(e.target.value)} />
                <Input
                  type="number"
                  label="Duration (min)"
                  value={sessionMins}
                  onChange={(e) => setSessionMins(e.target.value)}
                />
              </div>
            </>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Send Card</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 2. QUIZ CHALLENGE RUNNER MODAL
// ============================================================================
export function ChatQuizChallengeModal({
  challenge,
  open,
  onOpenChange,
  onComplete,
}: {
  challenge: Extract<StudyCardPayload, { kind: "quiz-challenge" }> | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onComplete: (challengeId: string, scorePct: number) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});

  if (!challenge) return null;
  const q = challenge.questions[idx];

  const finish = () => {
    let ok = 0;
    challenge.questions.forEach((item, i) => {
      if (answers[i] === item.correctAnswer) ok++;
    });
    const pct = Math.round((ok / Math.max(1, challenge.questions.length)) * 100);
    onComplete(challenge.challengeId, pct);
    toast.success(`Challenge finished: ${pct}%!`);
    setIdx(0);
    setAnswers({});
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <Badge variant="default" size="sm">
              <LightningChargeFill className="h-3 w-3" />
              Quiz Challenge
            </Badge>
            <span className="text-xs font-semibold text-text-muted">
              {idx + 1} / {challenge.questions.length}
            </span>
          </div>
          <DialogTitle>{challenge.title}</DialogTitle>
          <DialogDescription>Beat {challenge.challengerName}’s score!</DialogDescription>
        </DialogHeader>

        {q && (
          <div className="space-y-3">
            <p className="font-display text-sm font-bold text-text">{q.question}</p>
            <div className="space-y-2">
              {q.options.map((opt, oIdx) => (
                <button
                  key={oIdx}
                  type="button"
                  onClick={() => setAnswers((p) => ({ ...p, [idx]: oIdx }))}
                  className={`w-full rounded-xl border p-3 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    answers[idx] === oIdx
                      ? "border-primary bg-primary/12 text-primary"
                      : "border-border bg-surface-2/50 text-text hover:border-primary/40"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              {idx < challenge.questions.length - 1 ? (
                <Button
                  size="sm"
                  disabled={answers[idx] === undefined}
                  onClick={() => setIdx((i) => i + 1)}
                >
                  Next
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="success"
                  disabled={answers[idx] === undefined}
                  onClick={finish}
                >
                  Submit Score
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 3. FLASHCARD STUDY TOGETHER MODAL
// ============================================================================
export function ChatFlashcardModal({
  deck,
  open,
  onOpenChange,
}: {
  deck: Extract<StudyCardPayload, { kind: "flashcards" }> | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  if (!deck) return null;
  const card = deck.cards[idx];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{deck.title}</DialogTitle>
          <DialogDescription>
            Card {idx + 1} of {deck.cards.length} • Tap to flip
          </DialogDescription>
        </DialogHeader>

        {card && (
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="flex min-h-[160px] w-full flex-col items-center justify-center rounded-2xl border border-border bg-surface-2/70 p-6 text-center cursor-pointer"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary mb-2">
              {flipped ? "Answer" : "Prompt"}
            </span>
            <p className="font-display text-base font-bold text-text">
              {flipped ? card.back : card.front}
            </p>
          </button>
        )}

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={idx === 0}
            onClick={() => {
              setFlipped(false);
              setIdx((i) => Math.max(0, i - 1));
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5 mr-1" />
            Prev
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setFlipped(false);
              if (idx < deck.cards.length - 1) setIdx((i) => i + 1);
              else {
                setIdx(0);
                onOpenChange(false);
                toast.success("Deck complete!");
              }
            }}
          >
            {idx < deck.cards.length - 1 ? (
              <>
                Next <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </>
            ) : (
              "Done"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// 4. PRIVACY & SAFETY SETTINGS + PEER ANALYTICS + REPORT CONFIRM
// ============================================================================
export function ChatSafetySettingsModal({
  open,
  onOpenChange,
  privacy,
  onChangePrivacy,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  privacy: ChatPrivacySettings;
  onChangePrivacy: (next: ChatPrivacySettings) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-success" />
            Messenger Privacy & Preferences
          </DialogTitle>
          <DialogDescription>
            Control who can reach you and how notifications appear.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-text">Who can message you</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "connections", label: "Connections" },
                  { id: "same-track", label: "Same track" },
                  { id: "everyone", label: "Everyone" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangePrivacy({ ...privacy, whoCanMessage: opt.id })}
                  className={`rounded-xl border px-2.5 py-2 text-xs font-semibold cursor-pointer ${
                    privacy.whoCanMessage === opt.id
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border bg-surface-2/60 text-text-muted"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between text-xs text-text cursor-pointer">
            <span>Private notification previews (hide message content)</span>
            <Switch
              checked={privacy.privateNotifications}
              onCheckedChange={(v) =>
                onChangePrivacy({ ...privacy, privateNotifications: v })
              }
            />
          </label>

          <label className="flex items-center justify-between text-xs text-text cursor-pointer">
            <span>Sound chimes for send/receive</span>
            <Switch
              checked={privacy.soundEnabled}
              onCheckedChange={(v) => onChangePrivacy({ ...privacy, soundEnabled: v })}
            />
          </label>

          <label className="flex items-center justify-between text-xs text-text cursor-pointer">
            <span>Subtle haptic tap feedback</span>
            <Switch
              checked={privacy.hapticsEnabled}
              onCheckedChange={(v) => onChangePrivacy({ ...privacy, hapticsEnabled: v })}
            />
          </label>
        </div>

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ChatPeerAnalyticsModal({
  profile,
  open,
  onOpenChange,
}: {
  profile: any;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  if (!profile) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BarChart className="h-5 w-5 text-primary" />
            {profile.name || "Study Peer"} Stats
          </DialogTitle>
          <DialogDescription>
            {profile.focus_domain || "General"} · {profile.proficiency || "Learner"}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-border bg-surface-2/60 p-3 text-center">
            <Fire className="mx-auto h-4 w-4 text-warning" />
            <p className="mt-1 font-display text-lg font-extrabold text-text">
              {profile.streak ?? 0}d
            </p>
            <span className="text-[11px] text-text-muted">Streak</span>
          </div>
          <div className="rounded-xl border border-border bg-surface-2/60 p-3 text-center">
            <TrophyFill className="mx-auto h-4 w-4 text-primary" />
            <p className="mt-1 font-display text-lg font-extrabold text-text">
              {profile.xp ?? 0}
            </p>
            <span className="text-[11px] text-text-muted">Total XP</span>
          </div>
          <div className="rounded-xl border border-border bg-surface-2/60 p-3 text-center">
            <CheckCircleFill className="mx-auto h-4 w-4 text-success" />
            <p className="mt-1 font-display text-lg font-extrabold text-text">
              {profile.courses_completed ?? 0}
            </p>
            <span className="text-[11px] text-text-muted">Courses</span>
          </div>
          <div className="rounded-xl border border-border bg-surface-2/60 p-3 text-center">
            <span className="text-xs font-bold text-primary">Career Fit</span>
            <p className="mt-1 font-display text-lg font-extrabold text-text">
              {profile.career_fit_score ?? 0}%
            </p>
            <span className="text-[11px] text-text-muted">Readiness</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ChatQuickSwitchDialog({
  open,
  onOpenChange,
  conversations,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  conversations: ChatConversation[];
  onSelect: (conv: ChatConversation) => void;
}) {
  const [q, setQ] = useState("");
  const items = conversations.filter((c) =>
    `${c.peer.name} ${c.peer.focusDomain} ${c.peer.currentCourse || ""}`
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Quick Switch Conversation</DialogTitle>
          <DialogDescription>Jump directly to any peer study thread (Ctrl+K).</DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Type peer name or course..."
          className="h-10 rounded-xl"
        />
        <div className="max-h-60 overflow-y-auto space-y-1">
          {items.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onSelect(c);
                onOpenChange(false);
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-surface-2 cursor-pointer"
            >
              <span className="font-bold text-text">{c.peer.name}</span>
              <span className="text-text-muted">{c.peer.focusDomain}</span>
            </button>
          ))}
          {items.length === 0 && (
            <p className="py-4 text-center text-xs text-text-muted">No matching chats.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
