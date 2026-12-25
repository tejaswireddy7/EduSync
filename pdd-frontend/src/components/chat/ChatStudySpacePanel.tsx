import React from "react";
import {
  BookHalf,
  Fire,
  LightningChargeFill,
  PeopleFill,
  PinAngleFill,
  Stopwatch,
  TrophyFill,
} from "react-bootstrap-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressRing } from "@/components/ui/progress";
import {
  decodeStudyCard,
  getReadableMessagePreview,
  PeerUser,
  RawChatMessage,
} from "./ChatTypes";

export function ChatStudySpacePanel({
  peer,
  userName,
  userTrack,
  userCurrentCourse,
  userCourseProgress,
  userSkills,
  messages,
  pinnedMessageIds,
  mutualConnectionsCount,
  onStartFocusSession,
  onSendQuizChallenge,
  onShareNotes,
  onSendNudgeOrCheer,
  onJumpToMessage,
}: {
  peer: PeerUser;
  userName: string;
  userTrack?: string | null;
  userCurrentCourse?: string | null;
  userCourseProgress: number | null;
  userSkills: string[];
  messages: RawChatMessage[];
  pinnedMessageIds: string[];
  mutualConnectionsCount: number;
  onStartFocusSession: () => void;
  onSendQuizChallenge: () => void;
  onShareNotes: () => void;
  onSendNudgeOrCheer: (kind: "nudge" | "cheer") => void;
  onJumpToMessage?: (msgId: string) => void;
}) {
  const peerProgress = peer.currentCourseProgress;
  const bothHaveProgress =
    typeof userCourseProgress === "number" && typeof peerProgress === "number";

  const delta = bothHaveProgress ? userCourseProgress - peerProgress : 0;
  const comparisonText = !bothHaveProgress
    ? "Start a course to compare progress"
    : delta > 0
      ? `You're ${delta}% ahead`
      : delta < 0
        ? `${peer.name} is ${Math.abs(delta)}% ahead`
        : "Right in sync!";

  const sharedTopics = Array.from(
    new Set(
      [
        userTrack && peer.focusDomain && userTrack === peer.focusDomain ? userTrack : null,
        ...userSkills.filter((s) =>
          peer.skills.some((ps) => ps.toLowerCase() === s.toLowerCase()),
        ),
      ].filter(Boolean) as string[],
    ),
  );

  // Extract shared resources / attachments from thread
  const sharedResources = messages
    .map((m) => ({ msg: m, card: decodeStudyCard(m.message) }))
    .filter(
      ({ msg, card }) =>
        Boolean(msg.attachment_url) || card?.kind === "resource" || card?.kind === "code",
    )
    .slice(-5)
    .reverse();

  const pinnedMsgs = messages.filter((m) => pinnedMessageIds.includes(m.id));

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-surface/85 p-4 space-y-5">
      {/* Dual Progress Card */}
      <div
        className="rounded-2xl border border-primary/25 p-4 space-y-3"
        style={{
          background:
            "linear-gradient(135deg, color-mix(in srgb, var(--primary) 10%, var(--surface)), color-mix(in srgb, var(--accent) 8%, var(--surface)))",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-xs font-extrabold uppercase tracking-wider text-primary">
            You & {peer.name}
          </span>
          <Badge variant="subtle" size="sm">
            {comparisonText}
          </Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="flex flex-col items-center rounded-xl border border-border bg-surface/90 p-2.5 text-center">
            <ProgressRing
              value={userCourseProgress ?? 0}
              size={52}
              strokeWidth={5}
            />
            <span className="mt-1.5 text-xs font-bold text-text truncate max-w-full">
              {userName}
            </span>
            <span className="text-[10px] text-text-muted truncate max-w-full">
              {userCurrentCourse || userTrack || "Track active"}
            </span>
          </div>

          <div className="flex flex-col items-center rounded-xl border border-border bg-surface/90 p-2.5 text-center">
            <ProgressRing
              value={peerProgress ?? 0}
              size={52}
              strokeWidth={5}
            />
            <span className="mt-1.5 text-xs font-bold text-text truncate max-w-full">
              {peer.name}
            </span>
            <span className="text-[10px] text-text-muted truncate max-w-full">
              {peer.currentCourse || peer.focusDomain}
            </span>
          </div>
        </div>
      </div>

      {/* Study Together Actions */}
      <div className="space-y-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
          Study Together
        </span>
        <Button
          onClick={onStartFocusSession}
          className="w-full justify-start rounded-xl gap-2.5 min-h-[42px]"
        >
          <Stopwatch className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Start 25-min focus session</span>
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onSendQuizChallenge}
            className="rounded-xl gap-1.5 h-9 text-xs"
          >
            <LightningChargeFill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Quiz challenge</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={onShareNotes}
            className="rounded-xl gap-1.5 h-9 text-xs"
          >
            <BookHalf className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Share notes</span>
          </Button>
        </div>

        {/* Playful Nudge & Cheer */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSendNudgeOrCheer("nudge")}
            className="rounded-xl gap-1.5 h-9 text-xs"
          >
            <Fire className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
            <span>Nudge</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSendNudgeOrCheer("cheer")}
            className="rounded-xl gap-1.5 h-9 text-xs"
          >
            <TrophyFill className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            <span>Cheer</span>
          </Button>
        </div>
      </div>

      {/* Shared Topics & Mutual Connections */}
      <div className="space-y-2 border-t border-border pt-4">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-text-muted">
          <span>Shared Topics</span>
          {mutualConnectionsCount > 0 && (
            <span className="inline-flex items-center gap-1 normal-case font-semibold text-text">
              <PeopleFill className="h-3 w-3 text-primary" />
              {mutualConnectionsCount} mutual
            </span>
          )}
        </div>
        {sharedTopics.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {sharedTopics.map((topic) => (
              <Badge key={topic} variant="outline" size="sm">
                {topic}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-xs text-text-muted">
            {peer.focusDomain} ({peer.proficiency})
          </p>
        )}
      </div>

      {/* Pinned Messages */}
      <div className="space-y-2 border-t border-border pt-4">
        <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
          <PinAngleFill className="h-3 w-3 text-primary" />
          Pinned Messages ({pinnedMsgs.length})
        </span>
        {pinnedMsgs.length === 0 ? (
          <p className="text-xs text-text-muted">
            Long-press or open any message menu to pin key answers here.
          </p>
        ) : (
          <div className="space-y-1.5">
            {pinnedMsgs.map((pm) => (
              <button
                key={pm.id}
                type="button"
                onClick={() => onJumpToMessage?.(pm.id)}
                className="w-full rounded-xl border border-border bg-surface-2/60 p-2.5 text-left text-xs text-text hover:border-primary/40 cursor-pointer"
              >
                <p className="line-clamp-2">{getReadableMessagePreview(pm.message)}</p>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Shared Resources */}
      <div className="space-y-2 border-t border-border pt-4">
        <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
          Shared Study Resources ({sharedResources.length})
        </span>
        {sharedResources.length === 0 ? (
          <p className="text-xs text-text-muted">
            Use + in the chat composer to share code snippets, links, or files.
          </p>
        ) : (
          <div className="space-y-1.5">
            {sharedResources.map(({ msg, card }) => (
              <div
                key={msg.id}
                className="rounded-xl border border-border bg-surface-2/60 p-2.5 text-xs text-text"
              >
                <p className="font-semibold line-clamp-1">
                  {card?.kind === "resource"
                    ? card.title
                    : card?.kind === "code"
                      ? `${card.language} snippet`
                      : msg.attachment_name || "Attachment"}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
