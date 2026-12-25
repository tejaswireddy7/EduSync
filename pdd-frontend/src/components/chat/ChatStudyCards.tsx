import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  BookHalf,
  BookmarkCheckFill,
  BookmarkFill,
  BoxArrowUpRight,
  Calendar3,
  CheckCircleFill,
  CodeSlash,
  Fire,
  HandThumbsUpFill,
  LightningChargeFill,
  PlayFill,
  ReplyFill,
  Stars,
  TrophyFill,
} from "react-bootstrap-icons";
import { Copy, Check, Layers, ShieldAlert } from "lucide-react";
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
import { toast } from "@/components/ui/toast";
import { triggerConfetti } from "@/components/motion";
import {
  addSessionInviteToToday,
  StudyCardPayload,
} from "./ChatTypes";

// Lazy-loaded Shiki highlighter singleton cache
let shikiHighlightCache = new Map<string, string>();

function explainCodeSummary(language: string, code: string): string {
  const lines = code.trim().split("\n").length;
  const hasAsync = /\b(async|await|Promise|fetch)\b/.test(code);
  const hasHook = /\buse(State|Effect|Memo|Callback|Ref)\b/.test(code);
  const hasType = /\b(interface|type|extends|implements)\b/.test(code);

  const observations: string[] = [
    `This ${language || "code"} snippet spans ${lines} ${lines === 1 ? "line" : "lines"}.`,
  ];
  if (hasHook) {
    observations.push(
      "It leverages React hooks for component state or lifecycle synchronization — watch dependency arrays to prevent unnecessary re-renders.",
    );
  }
  if (hasAsync) {
    observations.push(
      "It performs asynchronous control flow; wrap network or I/O calls with try/catch error boundaries and clean cancellation guards.",
    );
  }
  if (hasType) {
    observations.push(
      "It defines explicit static types/interfaces, helping catch contract mismatches at compile time before runtime.",
    );
  }
  if (observations.length === 1) {
    observations.push(
      "Walk through inputs, transformations, and return values line-by-line to trace edge cases together with your study partner.",
    );
  }
  return observations.join(" ");
}

function ShikiCodeBlock({
  language,
  filename,
  code,
}: {
  language: string;
  filename?: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);
  const [html, setHtml] = useState<string | null>(null);
  const [aiExplain, setAiExplain] = useState<string | null>(null);

  const isDarkTheme =
    typeof document !== "undefined" && document.documentElement.classList.contains("dark");

  useEffect(() => {
    let active = true;
    const themeName = isDarkTheme ? "github-dark" : "github-light";
    const key = `${language}:${themeName}:${code}`;
    const cached = shikiHighlightCache.get(key);
    if (cached) {
      setHtml(cached);
      return;
    }

    (async () => {
      try {
        const shiki = await import("shiki/bundle/web");
        const rendered = await shiki.codeToHtml(code, {
          lang: language.toLowerCase() || "typescript",
          theme: themeName,
        });
        shikiHighlightCache.set(key, rendered);
        if (active) setHtml(rendered);
      } catch {
        // Unsupported language or offline bundle -> fallback cleanly to token-styled lines
      }
    })();

    return () => {
      active = false;
    };
  }, [code, language, isDarkTheme]);

  const codeLines = code.split("\n");

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface text-text shadow-xs w-full max-w-[440px]">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-2/80 px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <CodeSlash className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
          <Badge variant="subtle" size="sm">
            {language || "code"}
          </Badge>
          {filename && (
            <span className="truncate text-[11px] font-mono text-text-muted">{filename}</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(code);
            setCopied(true);
            toast.success("Code copied");
            window.setTimeout(() => setCopied(false), 1800);
          }}
          aria-label="Copy code snippet"
          className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-semibold text-text-muted hover:text-text cursor-pointer"
        >
          {copied ? <Check className="h-3 w-3 text-success" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>

      <div className="relative flex overflow-x-auto bg-surface p-3 font-mono text-[11.5px] leading-relaxed">
        {/* Line numbers */}
        <div
          aria-hidden="true"
          className="select-none pr-3 mr-3 border-r border-border text-right text-text-muted/60 tabular-nums shrink-0"
        >
          {codeLines.map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>

        {html ? (
          <div
            className="min-w-0 flex-1 [&>pre]:!bg-transparent [&>pre]:!p-0 [&>pre]:!m-0 [&_code]:!text-[11.5px]"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <pre className="m-0 min-w-0 flex-1 whitespace-pre text-text">
            <code>{code}</code>
          </pre>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border bg-surface-2/50 px-3 py-2">
        <Button
          variant="ghost"
          size="xs"
          onClick={() =>
            setAiExplain((prev) => (prev ? null : explainCodeSummary(language, code)))
          }
          className="h-7 gap-1.5 rounded-lg text-primary hover:bg-primary/10 px-2"
        >
          <Stars className="h-3 w-3" aria-hidden="true" />
          <span>{aiExplain ? "Hide explanation" : "Ask AI to explain"}</span>
        </Button>
      </div>

      {aiExplain && (
        <div className="border-t border-primary/20 bg-primary/8 px-3 py-2.5 text-xs text-text leading-relaxed">
          <strong className="text-primary">AI Study Breakdown: </strong>
          {aiExplain}
        </div>
      )}
    </div>
  );
}

export function StudyCardRenderer({
  card,
  messageId,
  isMine,
  peerName,
  userId,
  isSavedResource,
  quizChallengeResponse,
  sessionInviteResponse,
  hasHighFived,
  onSaveResource,
  onAcceptQuizChallenge,
  onOpenFlashcards,
  onRespondSessionInvite,
  onHighFive,
  onRequestExternalLink,
}: {
  card: StudyCardPayload;
  messageId: string;
  isMine: boolean;
  peerName: string;
  userId?: string | null;
  isSavedResource: boolean;
  quizChallengeResponse?: { score: number; completedAt: number };
  sessionInviteResponse?: "accepted" | "maybe" | "declined";
  hasHighFived: boolean;
  onSaveResource: (url: string, title: string) => void;
  onAcceptQuizChallenge: (card: Extract<StudyCardPayload, { kind: "quiz-challenge" }>) => void;
  onOpenFlashcards: (card: Extract<StudyCardPayload, { kind: "flashcards" }>) => void;
  onRespondSessionInvite: (
    inviteId: string,
    status: "accepted" | "maybe" | "declined",
    topic: string,
    durationMinutes: number,
  ) => void;
  onHighFive: (messageId: string) => void;
  onRequestExternalLink: (url: string) => void;
}) {
  const { prefersReducedMotion } = usePreferences();
  const confettiFiredRef = useRef(false);

  useEffect(() => {
    if (card.kind === "milestone" && !confettiFiredRef.current && !prefersReducedMotion) {
      confettiFiredRef.current = true;
      triggerConfetti({ reducedMotion: prefersReducedMotion, particleCount: 40, spread: 50 });
    }
  }, [card.kind, prefersReducedMotion]);

  if (card.kind === "resource") {
    return (
      <div className="w-full max-w-[340px] rounded-2xl border border-border bg-surface p-3.5 text-text shadow-xs space-y-2.5">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
            <BookHalf className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Badge variant="subtle" size="sm">
                {card.resourceType || "Resource"}
              </Badge>
              <span className="truncate text-[11px] text-text-muted">{card.source}</span>
            </div>
            <p className="mt-1 font-display text-sm font-bold text-text line-clamp-2">
              {card.title}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 pt-1 border-t border-border/70">
          <Button
            size="xs"
            variant="default"
            onClick={() => onRequestExternalLink(card.url)}
            className="flex-1 h-8 rounded-lg gap-1"
          >
            <BoxArrowUpRight className="h-3 w-3" aria-hidden="true" />
            <span>Open</span>
          </Button>
          <Button
            size="xs"
            variant={isSavedResource ? "success" : "outline"}
            onClick={() => onSaveResource(card.url, card.title)}
            className="h-8 rounded-lg gap-1"
          >
            {isSavedResource ? (
              <BookmarkCheckFill className="h-3 w-3" />
            ) : (
              <BookmarkFill className="h-3 w-3" />
            )}
            <span>{isSavedResource ? "Saved" : "Save"}</span>
          </Button>
        </div>
      </div>
    );
  }

  if (card.kind === "quiz-challenge") {
    const myScore = quizChallengeResponse?.score;
    return (
      <div className="w-full max-w-[350px] rounded-2xl border border-primary/30 bg-surface p-4 text-text shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="default" size="sm">
            <LightningChargeFill className="h-3 w-3" />
            Quiz Challenge
          </Badge>
          <span className="text-[11px] font-semibold text-text-muted">
            {card.questions.length} Qs • {card.subject}
          </span>
        </div>

        <div>
          <h4 className="font-display text-sm font-bold text-text">{card.title}</h4>
          <p className="text-xs text-text-muted mt-0.5">
            {isMine
              ? `You challenged ${peerName}`
              : `${card.challengerName} challenged you`}
          </p>
        </div>

        {(typeof card.challengerScore === "number" || typeof myScore === "number") && (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-surface-2/60 p-2.5 text-center">
            <div>
              <span className="text-[10px] font-bold uppercase text-text-muted">
                {card.challengerName}
              </span>
              <p className="font-display text-base font-extrabold text-primary tabular-nums">
                {typeof card.challengerScore === "number" ? `${card.challengerScore}%` : "—"}
              </p>
            </div>
            <div className="border-l border-border">
              <span className="text-[10px] font-bold uppercase text-text-muted">You</span>
              <p className="font-display text-base font-extrabold text-success tabular-nums">
                {typeof myScore === "number" ? `${myScore}%` : "Pending"}
              </p>
            </div>
          </div>
        )}

        <Button
          size="sm"
          variant={typeof myScore === "number" ? "outline" : "default"}
          onClick={() => onAcceptQuizChallenge(card)}
          className="w-full h-9 rounded-xl gap-1.5"
        >
          <PlayFill className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{typeof myScore === "number" ? "Play again" : "Accept Challenge"}</span>
        </Button>
      </div>
    );
  }

  if (card.kind === "flashcards") {
    const preview = card.cards[0];
    return (
      <div className="w-full max-w-[340px] rounded-2xl border border-border bg-surface p-3.5 text-text shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="subtle" size="sm">
            <Layers className="h-3 w-3" />
            Flashcards
          </Badge>
          <span className="text-[11px] font-semibold text-text-muted">
            {card.cards.length} cards
          </span>
        </div>
        <h4 className="font-display text-sm font-bold text-text">{card.title}</h4>
        {preview && (
          <div className="rounded-xl border border-dashed border-border bg-surface-2/60 p-2.5 text-xs text-text-muted">
            <span className="font-semibold text-text">Card 1: </span>
            {preview.front}
          </div>
        )}
        <Button
          size="sm"
          variant="outline"
          onClick={() => onOpenFlashcards(card)}
          className="w-full h-9 rounded-xl gap-1.5"
        >
          <PlayFill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Study together</span>
        </Button>
      </div>
    );
  }

  if (card.kind === "code") {
    return (
      <ShikiCodeBlock
        language={card.language}
        filename={card.filename}
        code={card.code}
      />
    );
  }

  if (card.kind === "session-invite") {
    return (
      <div className="w-full max-w-[350px] rounded-2xl border border-accent/35 bg-surface p-4 text-text shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="accent" size="sm">
            <Calendar3 className="h-3 w-3" />
            Study Session Invite
          </Badge>
          <span className="text-[11px] font-semibold text-text-muted">
            {card.durationMinutes} min
          </span>
        </div>
        <div>
          <h4 className="font-display text-sm font-bold text-text">{card.topic}</h4>
          <p className="text-xs text-text-muted mt-0.5">{card.dateTime}</p>
        </div>
        {sessionInviteResponse ? (
          <div className="flex items-center justify-between rounded-xl bg-surface-2/70 px-3 py-2 text-xs font-semibold">
            <span className="capitalize">Status: {sessionInviteResponse}</span>
            {sessionInviteResponse === "accepted" && (
              <span className="inline-flex items-center gap-1 text-success">
                <CheckCircleFill className="h-3.5 w-3.5" />
                Added to Today
              </span>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            <Button
              size="xs"
              variant="success"
              onClick={() => {
                onRespondSessionInvite(
                  card.inviteId,
                  "accepted",
                  card.topic,
                  card.durationMinutes,
                );
                addSessionInviteToToday(userId, card.topic, card.durationMinutes, peerName);
                toast.success("Session accepted & added to Today plan");
              }}
              className="h-8 rounded-lg"
            >
              Accept
            </Button>
            <Button
              size="xs"
              variant="outline"
              onClick={() =>
                onRespondSessionInvite(card.inviteId, "maybe", card.topic, card.durationMinutes)
              }
              className="h-8 rounded-lg"
            >
              Maybe
            </Button>
            <Button
              size="xs"
              variant="ghost"
              onClick={() =>
                onRespondSessionInvite(
                  card.inviteId,
                  "declined",
                  card.topic,
                  card.durationMinutes,
                )
              }
              className="h-8 rounded-lg"
            >
              Decline
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (card.kind === "milestone") {
    return (
      <div
        className="w-full max-w-[340px] rounded-2xl border border-success/35 p-4 text-text shadow-xs space-y-3"
        style={{
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--success) 12%, var(--surface)), var(--surface))",
        }}
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/15 text-success">
            <TrophyFill className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <Badge variant="success" size="sm">
              {card.badgeLabel || "Milestone"}
            </Badge>
            <p className="mt-1 font-display text-sm font-bold text-text">{card.headline}</p>
          </div>
        </div>
        <Button
          size="sm"
          variant={hasHighFived ? "success" : "outline"}
          onClick={() => onHighFive(messageId)}
          className="w-full h-9 rounded-xl gap-1.5"
        >
          <HandThumbsUpFill className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{hasHighFived ? "High-fived!" : "High-five"}</span>
        </Button>
      </div>
    );
  }

  if (card.kind === "reaction-fx") {
    return (
      <motion.div
        initial={prefersReducedMotion ? false : { scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={SPRING_TOKENS.bouncy}
        className={cn(
          "inline-flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-sm font-bold shadow-xs",
          card.fxType === "cheer"
            ? "border-success/35 bg-success/12 text-success"
            : "border-warning/35 bg-warning/12 text-warning",
        )}
      >
        {card.fxType === "cheer" ? (
          <TrophyFill className="h-4 w-4 shrink-0" />
        ) : (
          <Fire className="h-4 w-4 shrink-0" />
        )}
        <span>{card.note}</span>
      </motion.div>
    );
  }

  if (card.kind === "reply") {
    return (
      <div className="space-y-1.5">
        <div
          className={cn(
            "rounded-xl border-l-2 px-2.5 py-1.5 text-[11px]",
            isMine
              ? "border-primary-foreground/60 bg-black/15 text-primary-foreground/90"
              : "border-primary bg-surface-2 text-text-muted",
          )}
        >
          <div className="flex items-center gap-1 font-bold">
            <ReplyFill className="h-2.5 w-2.5" />
            <span>{card.replyAuthor}</span>
          </div>
          <p className="line-clamp-1 opacity-85">{card.replyPreview}</p>
        </div>
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{card.body}</p>
      </div>
    );
  }

  return null;
}

export function ExternalLinkSafetyModal({
  url,
  open,
  onOpenChange,
}: {
  url: string | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  if (!url) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-warning" />
            Leaving EduSync
          </DialogTitle>
          <DialogDescription>
            Always verify shared study links from peers before signing into external sites.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-xl border border-border bg-surface-2 p-3 text-xs font-mono text-text break-all">
          {url}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Stay in Chat
          </Button>
          <Button
            onClick={() => {
              window.open(url, "_blank", "noopener,noreferrer");
              onOpenChange(false);
            }}
            className="gap-1.5"
          >
            <BoxArrowUpRight className="h-3.5 w-3.5" />
            <span>Open link</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
