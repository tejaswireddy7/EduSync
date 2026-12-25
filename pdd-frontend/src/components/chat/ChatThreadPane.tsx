import React, { useEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { AnimatePresence, motion } from "framer-motion";
import { useDrag } from "@use-gesture/react";
import {
  ArrowDown,
  ArrowLeft,
  BookHalf,
  Calendar3,
  Check,
  CheckAll,
  CodeSlash,
  EmojiSmile,
  ExclamationTriangleFill,
  FileEarmarkText,
  Image as ImageIcon,
  LightningChargeFill,
  MicFill,
  Paperclip,
  PinAngle,
  PinAngleFill,
  PlusLg,
  ReplyFill,
  Search,
  SendFill,
  Stopwatch,
  ThreeDotsVertical,
  X,
} from "react-bootstrap-icons";
import { Layers, PanelRight, RotateCw } from "lucide-react";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { StudyCardRenderer } from "./ChatStudyCards";
import {
  ChatClientState,
  ChatConversation,
  decodeStudyCard,
  encodeStudyCard,
  formatDayDivider,
  getReadableMessagePreview,
  RawChatMessage,
  StudyCardPayload,
} from "./ChatTypes";

const QUICK_EMOJIS = ["👍", "🔥", "💡", "🎉", "❤️"];
const SLASH_COMMANDS = [
  { cmd: "/quiz", label: "Send Quiz Challenge", type: "quiz-challenge" as const },
  { cmd: "/resource", label: "Share Resource Card", type: "resource" as const },
  { cmd: "/code", label: "Share Code Snippet", type: "code" as const },
  { cmd: "/session", label: "Schedule Study Session", type: "session-invite" as const },
];

type ThreadRow =
  | { kind: "day"; id: string; label: string }
  | { kind: "unread-divider"; id: string; count: number }
  | { kind: "message"; id: string; msg: RawChatMessage; isMine: boolean; showSenderGap: boolean };

function isImageAttachment(url?: string | null, name?: string | null): boolean {
  const s = `${url || ""} ${name || ""}`.toLowerCase();
  return /\.(png|jpe?g|gif|webp|avif)(\?|$|\s)/.test(s);
}

function MessageBubbleRow({
  msg,
  isMine,
  showSenderGap,
  peerName,
  currentUserId,
  isPinned,
  isEdited,
  reactionsMap,
  clientState,
  activeTheme,
  onReply,
  onToggleReaction,
  onTogglePinMsg,
  onSaveNote,
  onStartEdit,
  onDeleteMsg,
  onReportMsg,
  onRetrySend,
  onOpenLightbox,
  onSaveResource,
  onAcceptQuizChallenge,
  onOpenFlashcards,
  onRespondSessionInvite,
  onHighFive,
  onRequestExternalLink,
}: {
  msg: RawChatMessage;
  isMine: boolean;
  showSenderGap: boolean;
  peerName: string;
  currentUserId: string;
  isPinned: boolean;
  isEdited: boolean;
  reactionsMap: Record<string, string[]>;
  clientState: ChatClientState;
  activeTheme: string;
  onReply: (m: RawChatMessage) => void;
  onToggleReaction: (msgId: string, emoji: string) => void;
  onTogglePinMsg: (msgId: string) => void;
  onSaveNote: (m: RawChatMessage) => void;
  onStartEdit: (m: RawChatMessage) => void;
  onDeleteMsg: (msgId: string) => void;
  onReportMsg: (msgId: string) => void;
  onRetrySend: (m: RawChatMessage) => void;
  onOpenLightbox: (url: string, name?: string | null) => void;
  onSaveResource: (url: string, title: string) => void;
  onAcceptQuizChallenge: (card: Extract<StudyCardPayload, { kind: "quiz-challenge" }>) => void;
  onOpenFlashcards: (card: Extract<StudyCardPayload, { kind: "flashcards" }>) => void;
  onRespondSessionInvite: (
    inviteId: string,
    status: "accepted" | "maybe" | "declined",
    topic: string,
    durationMinutes: number,
  ) => void;
  onHighFive: (msgId: string) => void;
  onRequestExternalLink: (url: string) => void;
}) {
  const { prefersReducedMotion, haptic } = usePreferences();
  const [swipeX, setSwipeX] = useState(0);
  const [showEmojiHover, setShowEmojiHover] = useState(false);

  const displayedText = clientState.editedMessages[msg.id] ?? msg.message;
  const card = decodeStudyCard(displayedText);
  const isCardOnly = Boolean(card && card.kind !== "reply");

  const bindSwipeReply = useDrag(
    ({ active, movement: [mx], velocity: [vx], direction: [dx], event }) => {
      const pointerType = (event as PointerEvent | undefined)?.pointerType;
      if (pointerType && pointerType === "mouse") return;
      if (active) {
        if (mx > 0) setSwipeX(Math.min(64, mx * 0.7));
      } else {
        const trigger = mx > 52 || (vx > 0.4 && dx > 0 && mx > 24);
        setSwipeX(0);
        if (trigger) {
          haptic("tap");
          onReply(msg);
        }
      }
    },
    { axis: "x", filterTaps: true, pointer: { touch: true } },
  );

  // Theme-aware own-message bubble look
  const mineBubbleClass =
    activeTheme === "contrast"
      ? "border-2 border-primary bg-primary text-primary-foreground"
      : activeTheme === "midnight"
        ? "border border-primary/50 bg-primary/90 text-primary-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--primary)_22%,transparent)]"
        : activeTheme === "forest"
          ? "bg-primary/90 text-primary-foreground"
          : "bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-xs";

  const peerBubbleClass =
    activeTheme === "contrast"
      ? "border-2 border-border bg-surface text-text"
      : "border border-border bg-surface text-text shadow-xs";

  const reactionEntries = Object.entries(reactionsMap).filter(([, users]) => users.length > 0);

  const timeLabel = (() => {
    const d = new Date(msg.created_at);
    return Number.isNaN(d.getTime())
      ? ""
      : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  })();

  return (
    <div
      {...bindSwipeReply()}
      onMouseEnter={() => setShowEmojiHover(true)}
      onMouseLeave={() => setShowEmojiHover(false)}
      onDoubleClick={() => {
        haptic("tap");
        onToggleReaction(msg.id, "❤️");
      }}
      style={{ transform: swipeX ? `translateX(${swipeX}px)` : undefined }}
      className={cn(
        "group relative flex flex-col px-3 sm:px-5",
        showSenderGap ? "pt-3" : "pt-1",
        isMine ? "items-end" : "items-start",
      )}
    >
      <div
        className={cn(
          "flex max-w-[90%] sm:max-w-[78%] items-end gap-1.5",
          isMine ? "flex-row-reverse" : "flex-row",
        )}
      >
        {/* Main Bubble or Study Card */}
        {isCardOnly && card ? (
          <div className="space-y-1">
            <StudyCardRenderer
              card={card}
              messageId={msg.id}
              isMine={isMine}
              peerName={peerName}
              userId={currentUserId}
              isSavedResource={
                card.kind === "resource" && clientState.savedResourceUrls.includes(card.url)
              }
              quizChallengeResponse={
                card.kind === "quiz-challenge"
                  ? clientState.quizChallengeResponses[card.challengeId]
                  : undefined
              }
              sessionInviteResponse={
                card.kind === "session-invite"
                  ? clientState.sessionInviteResponses[card.inviteId]
                  : undefined
              }
              hasHighFived={clientState.highFivedMessageIds.includes(msg.id)}
              onSaveResource={onSaveResource}
              onAcceptQuizChallenge={onAcceptQuizChallenge}
              onOpenFlashcards={onOpenFlashcards}
              onRespondSessionInvite={onRespondSessionInvite}
              onHighFive={onHighFive}
              onRequestExternalLink={onRequestExternalLink}
            />
          </div>
        ) : (
          <div
            className={cn(
              "relative rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
              isMine
                ? cn("rounded-br-sm", mineBubbleClass)
                : cn("rounded-bl-sm", peerBubbleClass),
            )}
          >
            {/* Image or File Attachment */}
            {msg.attachment_url && (
              <div className="mb-2">
                {isImageAttachment(msg.attachment_url, msg.attachment_name) ? (
                  <button
                    type="button"
                    onClick={() => onOpenLightbox(msg.attachment_url!, msg.attachment_name)}
                    className="overflow-hidden rounded-xl border border-border/50 block cursor-pointer"
                  >
                    <img
                      src={msg.attachment_url}
                      alt={msg.attachment_name || "Attachment"}
                      className="max-h-52 w-auto object-cover"
                    />
                  </button>
                ) : (
                  <a
                    href={msg.attachment_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-xl border border-border/40 bg-black/10 px-3 py-2 text-xs font-semibold hover:underline"
                  >
                    <FileEarmarkText className="h-4 w-4 shrink-0" />
                    <span className="truncate">{msg.attachment_name || "Download file"}</span>
                  </a>
                )}
              </div>
            )}

            {card && card.kind === "reply" ? (
              <StudyCardRenderer
                card={card}
                messageId={msg.id}
                isMine={isMine}
                peerName={peerName}
                userId={currentUserId}
                isSavedResource={false}
                hasHighFived={false}
                onSaveResource={onSaveResource}
                onAcceptQuizChallenge={onAcceptQuizChallenge}
                onOpenFlashcards={onOpenFlashcards}
                onRespondSessionInvite={onRespondSessionInvite}
                onHighFive={onHighFive}
                onRequestExternalLink={onRequestExternalLink}
              />
            ) : (
              <p className="whitespace-pre-wrap break-words">{displayedText}</p>
            )}
          </div>
        )}

        {/* Hover Quick Emoji & Context Actions */}
        <div
          className={cn(
            "flex items-center gap-0.5 transition-opacity",
            showEmojiHover ? "opacity-100" : "opacity-0 group-focus-within:opacity-100",
          )}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="React to message"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-surface border border-border text-text-muted hover:text-text cursor-pointer"
              >
                <EmojiSmile className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" className="flex items-center gap-1 p-1.5 min-w-0">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onToggleReaction(msg.id, em)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-base hover:bg-surface-2 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Message actions"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-surface border border-border text-text-muted hover:text-text cursor-pointer"
              >
                <ThreeDotsVertical className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align={isMine ? "end" : "start"}>
              <DropdownMenuItem onClick={() => onReply(msg)}>
                <ReplyFill className="h-3.5 w-3.5 mr-2" />
                Reply
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  navigator.clipboard?.writeText(getReadableMessagePreview(displayedText));
                  toast.success("Copied to clipboard");
                }}
              >
                Copy text
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onTogglePinMsg(msg.id)}>
                <PinAngleFill className="h-3.5 w-3.5 mr-2" />
                {isPinned ? "Unpin message" : "Pin message"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onSaveNote(msg)}>
                <BookHalf className="h-3.5 w-3.5 mr-2" />
                Save to study notes
              </DropdownMenuItem>
              {isMine && !card && (
                <DropdownMenuItem onClick={() => onStartEdit(msg)}>
                  Edit message
                </DropdownMenuItem>
              )}
              {isMine && (
                <DropdownMenuItem
                  onClick={() => onDeleteMsg(msg.id)}
                  className="text-danger focus:text-danger"
                >
                  Delete
                </DropdownMenuItem>
              )}
              {!isMine && (
                <DropdownMenuItem
                  onClick={() => onReportMsg(msg.id)}
                  className="text-warning focus:text-warning"
                >
                  Report message
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Reactions + Meta/Read Receipts Row */}
      <div
        className={cn(
          "mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-text-muted",
          isMine ? "justify-end" : "justify-start",
        )}
      >
        {reactionEntries.map(([emoji, users]) => {
          const reactedByMe = users.includes(currentUserId);
          return (
            <motion.button
              key={emoji}
              type="button"
              initial={prefersReducedMotion ? false : { scale: 0.7 }}
              animate={{ scale: 1 }}
              transition={SPRING_TOKENS.bouncy}
              onClick={() => onToggleReaction(msg.id, emoji)}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold cursor-pointer",
                reactedByMe
                  ? "border-primary/40 bg-primary/15 text-primary"
                  : "border-border bg-surface text-text",
              )}
            >
              <span>{emoji}</span>
              <span>{users.length}</span>
            </motion.button>
          );
        })}

        {isPinned && (
          <span className="inline-flex items-center gap-0.5 text-primary font-semibold">
            <PinAngleFill className="h-2.5 w-2.5" />
            Pinned
          </span>
        )}
        {isEdited && <span>(edited)</span>}
        <span className="tabular-nums">{timeLabel}</span>

        {isMine && (
          <>
            {msg.deliveryState === "sending" ? (
              <span className="italic">Sending...</span>
            ) : msg.deliveryState === "failed" ? (
              <button
                type="button"
                onClick={() => onRetrySend(msg)}
                className="inline-flex items-center gap-1 font-bold text-danger hover:underline cursor-pointer"
              >
                <RotateCw className="h-2.5 w-2.5" />
                Retry
              </button>
            ) : msg.is_read ? (
              <CheckAll className="h-3.5 w-3.5 text-primary" aria-label="Read" />
            ) : (
              <Check className="h-3.5 w-3.5 text-text-muted" aria-label="Sent" />
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function ChatThreadPane({
  conversation,
  messages,
  currentUserId,
  clientState,
  activeTheme,
  hasMore,
  loadingMore,
  isPeerTyping,
  isPinnedConv,
  isMutedConv,
  studyPanelOpen,
  onBackMobile,
  onTogglePinConv,
  onToggleMuteConv,
  onArchiveConv,
  onBlockPeer,
  onDisconnectPeer,
  onReportConv,
  onOpenPrivacySettings,
  onToggleStudyPanel,
  onStartFocusSession,
  onLoadOlder,
  onSendMessage,
  onUploadFile,
  onOpenComposerTool,
  onToggleReaction,
  onTogglePinMessage,
  onSaveNote,
  onEditMessage,
  onDeleteMessage,
  onSaveResource,
  onAcceptQuizChallenge,
  onOpenFlashcards,
  onRespondSessionInvite,
  onHighFive,
  onRequestExternalLink,
  onUpdateDraft,
}: {
  conversation: ChatConversation;
  messages: RawChatMessage[];
  currentUserId: string;
  clientState: ChatClientState;
  activeTheme: string;
  hasMore: boolean;
  loadingMore: boolean;
  isPeerTyping: boolean;
  isPinnedConv: boolean;
  isMutedConv: boolean;
  studyPanelOpen: boolean;
  onBackMobile: () => void;
  onTogglePinConv: () => void;
  onToggleMuteConv: () => void;
  onArchiveConv: () => void;
  onBlockPeer: () => void;
  onDisconnectPeer: () => void;
  onReportConv: () => void;
  onOpenPrivacySettings: () => void;
  onToggleStudyPanel: () => void;
  onStartFocusSession: () => void;
  onLoadOlder: () => void;
  onSendMessage: (text: string) => Promise<void>;
  onUploadFile: (file: File) => Promise<void>;
  onOpenComposerTool: (
    tool: "resource" | "quiz-challenge" | "flashcards" | "code" | "session-invite",
  ) => void;
  onToggleReaction: (msgId: string, emoji: string) => void;
  onTogglePinMessage: (msgId: string) => void;
  onSaveNote: (m: RawChatMessage) => void;
  onEditMessage: (msgId: string, newText: string) => void;
  onDeleteMessage: (msgId: string) => void;
  onSaveResource: (url: string, title: string) => void;
  onAcceptQuizChallenge: (card: Extract<StudyCardPayload, { kind: "quiz-challenge" }>) => void;
  onOpenFlashcards: (card: Extract<StudyCardPayload, { kind: "flashcards" }>) => void;
  onRespondSessionInvite: (
    inviteId: string,
    status: "accepted" | "maybe" | "declined",
    topic: string,
    durationMinutes: number,
  ) => void;
  onHighFive: (msgId: string) => void;
  onRequestExternalLink: (url: string) => void;
  onUpdateDraft: (convId: string, text: string) => void;
}) {
  const { prefersReducedMotion, haptic } = usePreferences();
  const [threadSearchOpen, setThreadSearchOpen] = useState(false);
  const [threadSearchQuery, setThreadSearchQuery] = useState("");
  const [replyTarget, setReplyTarget] = useState<RawChatMessage | null>(null);
  const [editingTarget, setEditingTarget] = useState<RawChatMessage | null>(null);
  const [draft, setDraft] = useState(clientState.drafts[conversation.id] || "");
  const [composerFocused, setComposerFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name?: string | null } | null>(
    null,
  );
  const [viewportBottomPad, setViewportBottomPad] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const scrollParentRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef(0);

  // Sync draft when switching conversations
  useEffect(() => {
    setDraft(clientState.drafts[conversation.id] || "");
    setReplyTarget(null);
    setEditingTarget(null);
    setThreadSearchOpen(false);
    setThreadSearchQuery("");
  }, [conversation.id]);

  // Respect mobile on-screen keyboard via visualViewport
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const updatePad = () => {
      const diff = Math.max(0, window.innerHeight - vv.height);
      setViewportBottomPad(diff > 100 ? diff : 0);
    };
    vv.addEventListener("resize", updatePad);
    return () => vv.removeEventListener("resize", updatePad);
  }, []);

  // Build visible messages list with soft deletes and optional thread search
  const visibleMessages = useMemo(() => {
    const q = threadSearchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      if (clientState.deletedMessageIds.includes(m.id)) return false;
      if (q) {
        const preview = getReadableMessagePreview(
          clientState.editedMessages[m.id] ?? m.message,
        ).toLowerCase();
        if (!preview.includes(q)) return false;
      }
      return true;
    });
  }, [messages, clientState.deletedMessageIds, clientState.editedMessages, threadSearchQuery]);

  // Flatten messages into rows with day dividers & unread divider
  const rows: ThreadRow[] = useMemo(() => {
    const out: ThreadRow[] = [];
    let lastDay = "";
    let lastSender = "";
    let unreadInserted = false;
    const unreadMsgs = visibleMessages.filter(
      (m) => m.sender_id !== currentUserId && !m.is_read,
    );

    visibleMessages.forEach((m) => {
      const dayLabel = formatDayDivider(m.created_at);
      if (dayLabel !== lastDay) {
        out.push({ kind: "day", id: `day-${dayLabel}-${m.id}`, label: dayLabel });
        lastDay = dayLabel;
        lastSender = "";
      }
      if (
        !unreadInserted &&
        unreadMsgs.length > 0 &&
        m.id === unreadMsgs[0].id
      ) {
        out.push({
          kind: "unread-divider",
          id: `unread-${m.id}`,
          count: unreadMsgs.length,
        });
        unreadInserted = true;
      }
      const isMine = m.sender_id === currentUserId;
      out.push({
        kind: "message",
        id: m.id,
        msg: m,
        isMine,
        showSenderGap: m.sender_id !== lastSender,
      });
      lastSender = m.sender_id;
    });
    return out;
  }, [visibleMessages, currentUserId]);

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: (index) => (rows[index]?.kind === "message" ? 84 : 36),
    overscan: 8,
  });

  // Auto-scroll to bottom on conversation load or new message arrival (if near bottom)
  useEffect(() => {
    if (rows.length === 0) {
      prevMsgCountRef.current = 0;
      return;
    }
    const isInitialOrSwitch = prevMsgCountRef.current === 0;
    const increased = rows.length > prevMsgCountRef.current;
    prevMsgCountRef.current = rows.length;

    if (isInitialOrSwitch || (increased && !showJumpToLatest)) {
      window.requestAnimationFrame(() => {
        try {
          rowVirtualizer.scrollToIndex(rows.length - 1, { align: "end" });
        } catch {
          // Ignore unmount race
        }
      });
    }
  }, [rows.length, conversation.id]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollTop < 40 && hasMore && !loadingMore) {
      onLoadOlder();
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowJumpToLatest(distanceFromBottom > 240);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    if (editingTarget) {
      onEditMessage(editingTarget.id, trimmed);
      setEditingTarget(null);
      setDraft("");
      onUpdateDraft(conversation.id, "");
      return;
    }

    setSending(true);
    haptic("tap");
    const payload = replyTarget
      ? encodeStudyCard({
          kind: "reply",
          replyToId: replyTarget.id,
          replyAuthor:
            replyTarget.sender_id === currentUserId ? "You" : conversation.peer.name,
          replyPreview: getReadableMessagePreview(replyTarget.message),
          body: trimmed,
        })
      : trimmed;

    setDraft("");
    setReplyTarget(null);
    onUpdateDraft(conversation.id, "");
    try {
      await onSendMessage(payload);
    } finally {
      setSending(false);
    }
  };

  const slashMatch = draft.startsWith("/") && !draft.includes(" ")
    ? SLASH_COMMANDS.filter((c) => c.cmd.startsWith(draft.toLowerCase()))
    : [];

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden bg-background"
      style={{ paddingBottom: viewportBottomPad ? `${viewportBottomPad}px` : undefined }}
    >
      {/* Hidden File/Image Inputs */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) await onUploadFile(f);
          e.target.value = "";
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) await onUploadFile(f);
          e.target.value = "";
        }}
      />

      {/* Subtle Theme-Token Gradient Mesh behind thread (disabled under reduced-motion or Contrast) */}
      {!prefersReducedMotion && activeTheme !== "contrast" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            background:
              "radial-gradient(circle at 15% 20%, color-mix(in srgb, var(--primary) 18%, transparent), transparent 45%), radial-gradient(circle at 85% 80%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 45%)",
          }}
        />
      )}

      {/* THREAD HEADER */}
      <header className="relative z-10 flex items-center justify-between gap-2 border-b border-border bg-surface/95 px-3 py-2.5 sm:px-4 backdrop-blur">
        <div className="flex items-center gap-2.5 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBackMobile}
            aria-label="Back to conversations"
            className="lg:hidden h-10 w-10 p-0 rounded-xl shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>

          <div className="relative shrink-0">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full font-display text-xs font-extrabold text-white"
              style={{
                background: `linear-gradient(135deg, ${conversation.peer.colors[0] || "var(--primary)"}, ${conversation.peer.colors[1] || "var(--accent)"})`,
              }}
            >
              {conversation.peer.initials}
            </div>
            {conversation.peer.presence && (
              <span
                className={cn(
                  "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-surface",
                  conversation.peer.presence === "online"
                    ? "bg-success"
                    : conversation.peer.presence === "studying"
                      ? "bg-primary"
                      : "bg-warning",
                )}
              />
            )}
          </div>

          <div className="min-w-0">
            <h2 className="truncate font-display text-sm sm:text-base font-bold text-text">
              {conversation.peer.name}
            </h2>
            {conversation.peer.currentCourse ? (
              <p className="truncate text-[11px] font-medium text-primary">
                Studying {conversation.peer.currentCourse}
              </p>
            ) : (
              <p className="truncate text-[11px] text-text-muted">
                {conversation.peer.focusDomain} · {conversation.peer.proficiency}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={onStartFocusSession}
            className="hidden sm:inline-flex h-9 rounded-xl gap-1.5 text-xs"
          >
            <Stopwatch className="h-3.5 w-3.5 text-primary" />
            <span>Study session</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={onTogglePinConv}
            aria-label={isPinnedConv ? "Unpin conversation" : "Pin conversation"}
            className="h-9 w-9 p-0 rounded-xl"
          >
            {isPinnedConv ? (
              <PinAngleFill className="h-4 w-4 text-primary" />
            ) : (
              <PinAngle className="h-4 w-4" />
            )}
          </Button>

          <Button
            variant={threadSearchOpen ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setThreadSearchOpen((o) => !o)}
            aria-label="Search in conversation"
            className="h-9 w-9 p-0 rounded-xl"
          >
            <Search className="h-4 w-4" />
          </Button>

          <Button
            variant={studyPanelOpen ? "secondary" : "ghost"}
            size="sm"
            onClick={onToggleStudyPanel}
            aria-label="Toggle Study Space panel"
            className="h-9 w-9 p-0 rounded-xl"
          >
            <PanelRight className="h-4 w-4" />
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label="More conversation options"
                className="h-9 w-9 p-0 rounded-xl"
              >
                <ThreeDotsVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onStartFocusSession} className="sm:hidden">
                Start 25-min study session
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onToggleMuteConv}>
                {isMutedConv ? "Unmute notifications" : "Mute notifications"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onArchiveConv}>Archive chat</DropdownMenuItem>
              <DropdownMenuItem onClick={onOpenPrivacySettings}>
                Privacy & safety settings
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDisconnectPeer} className="text-danger focus:text-danger">
                Disconnect peer
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onBlockPeer} className="text-danger focus:text-danger">
                Block peer
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onReportConv} className="text-warning focus:text-warning">
                Report conversation
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Inline Search In Chat Bar */}
      {threadSearchOpen && (
        <div className="relative z-10 flex items-center gap-2 border-b border-border bg-surface-2/80 px-4 py-2">
          <Search className="h-3.5 w-3.5 text-text-muted" />
          <Input
            value={threadSearchQuery}
            onChange={(e) => setThreadSearchQuery(e.target.value)}
            placeholder="Search messages in this chat..."
            autoFocus
            className="h-8 text-xs rounded-lg"
          />
          <Button
            variant="ghost"
            size="xs"
            onClick={() => {
              setThreadSearchOpen(false);
              setThreadSearchQuery("");
            }}
          >
            Close
          </Button>
        </div>
      )}

      {/* VIRTUALIZED MESSAGE LIST */}
      <div
        ref={scrollParentRef}
        onScroll={handleScroll}
        className="relative z-10 flex-1 overflow-y-auto py-3"
      >
        {loadingMore && (
          <div className="py-2 text-center text-xs text-text-muted">Loading earlier messages...</div>
        )}

        {rows.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center space-y-3">
            <Badge variant="subtle" size="sm">
              New Study Thread
            </Badge>
            <h3 className="font-display text-base font-bold text-text">
              Say hello to {conversation.peer.name}
            </h3>
            <p className="max-w-sm text-xs text-text-muted">
              Send a message, challenge them to a quick quiz, or use <code className="font-mono">/session</code> to schedule a 25-minute focus sprint together.
            </p>
          </div>
        ) : (
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const row = rows[virtualRow.index];
              return (
                <div
                  key={row.id}
                  data-index={virtualRow.index}
                  ref={rowVirtualizer.measureElement}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  {row.kind === "day" ? (
                    <div className="my-3 flex justify-center">
                      <span className="rounded-full border border-border bg-surface/90 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-text-muted shadow-2xs">
                        {row.label}
                      </span>
                    </div>
                  ) : row.kind === "unread-divider" ? (
                    <div className="my-3 flex items-center gap-3 px-4">
                      <span className="h-px flex-1 bg-primary/40" />
                      <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-bold text-primary">
                        {row.count} new {row.count === 1 ? "message" : "messages"}
                      </span>
                      <span className="h-px flex-1 bg-primary/40" />
                    </div>
                  ) : (
                    <MessageBubbleRow
                      msg={row.msg}
                      isMine={row.isMine}
                      showSenderGap={row.showSenderGap}
                      peerName={conversation.peer.name}
                      currentUserId={currentUserId}
                      isPinned={(clientState.pinnedMessageIds[conversation.id] || []).includes(
                        row.msg.id,
                      )}
                      isEdited={Boolean(clientState.editedMessages[row.msg.id])}
                      reactionsMap={clientState.reactions[row.msg.id] || {}}
                      clientState={clientState}
                      activeTheme={activeTheme}
                      onReply={(m) => setReplyTarget(m)}
                      onToggleReaction={onToggleReaction}
                      onTogglePinMsg={onTogglePinMessage}
                      onSaveNote={onSaveNote}
                      onStartEdit={(m) => {
                        setEditingTarget(m);
                        setDraft(clientState.editedMessages[m.id] ?? m.message);
                      }}
                      onDeleteMsg={onDeleteMessage}
                      onReportMsg={onReportConv}
                      onRetrySend={(m) => void onSendMessage(m.message)}
                      onOpenLightbox={(url, name) => setLightboxImage({ url, name })}
                      onSaveResource={onSaveResource}
                      onAcceptQuizChallenge={onAcceptQuizChallenge}
                      onOpenFlashcards={onOpenFlashcards}
                      onRespondSessionInvite={onRespondSessionInvite}
                      onHighFive={onHighFive}
                      onRequestExternalLink={onRequestExternalLink}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Typing indicator */}
        {isPeerTyping && (
          <div className="flex items-center gap-2 px-5 pt-2">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold text-white"
              style={{ background: conversation.peer.colors[0] || "var(--primary)" }}
            >
              {conversation.peer.initials}
            </div>
            <div className="flex items-center gap-1 rounded-2xl border border-border bg-surface px-3 py-2">
              {[0, 1, 2].map((dot) => (
                <motion.span
                  key={dot}
                  animate={prefersReducedMotion ? undefined : { y: [0, -3, 0] }}
                  transition={{ duration: 0.7, repeat: Infinity, delay: dot * 0.15 }}
                  className="h-1.5 w-1.5 rounded-full bg-text-muted"
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Jump to latest floating pill */}
      {showJumpToLatest && (
        <div className="pointer-events-none absolute bottom-20 right-5 z-20">
          <Button
            size="sm"
            onClick={() => {
              rowVirtualizer.scrollToIndex(Math.max(0, rows.length - 1), { align: "end" });
              setShowJumpToLatest(false);
            }}
            className="pointer-events-auto rounded-full shadow-lg gap-1.5"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            <span>Jump to latest</span>
          </Button>
        </div>
      )}

      {/* COMPOSER BAR */}
      <footer className="relative z-10 border-t border-border bg-surface/95 p-3 backdrop-blur">
        {/* Slash Commands Popup */}
        {slashMatch.length > 0 && (
          <div className="mb-2 rounded-2xl border border-border bg-surface p-1.5 shadow-lg space-y-0.5">
            {slashMatch.map((item) => (
              <button
                key={item.cmd}
                type="button"
                onClick={() => {
                  setDraft("");
                  onUpdateDraft(conversation.id, "");
                  onOpenComposerTool(item.type);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-text hover:bg-surface-2 cursor-pointer"
              >
                <span>{item.label}</span>
                <Badge variant="subtle" size="sm">
                  {item.cmd}
                </Badge>
              </button>
            ))}
          </div>
        )}

        {/* Quoted Reply or Edit Banner */}
        {(replyTarget || editingTarget) && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/8 px-3 py-2 text-xs">
            <div className="min-w-0">
              <span className="font-bold text-primary">
                {editingTarget
                  ? "Editing message"
                  : `Replying to ${replyTarget?.sender_id === currentUserId ? "yourself" : conversation.peer.name}`}
              </span>
              <p className="truncate text-text-muted">
                {getReadableMessagePreview(
                  (editingTarget || replyTarget)?.message || "",
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setReplyTarget(null);
                setEditingTarget(null);
              }}
              aria-label="Cancel reply or edit"
              className="text-text-muted hover:text-text cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className={cn(
            "flex items-center gap-2 rounded-2xl border bg-surface-2/70 p-1.5 transition-all",
            composerFocused ? "border-primary shadow-sm ring-1 ring-primary/20" : "border-border",
          )}
        >
          {/* "+" Study Card & Attachment Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Add study card or attachment"
                className="h-10 w-10 p-0 rounded-xl shrink-0"
              >
                <PlusLg className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="top" className="w-56">
              <DropdownMenuItem onClick={() => onOpenComposerTool("resource")}>
                <BookHalf className="h-4 w-4 mr-2 text-primary" />
                Share Resource Card
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onOpenComposerTool("quiz-challenge")}>
                <LightningChargeFill className="h-4 w-4 mr-2 text-warning" />
                Send Quiz Challenge
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onOpenComposerTool("flashcards")}>
                <Layers className="h-4 w-4 mr-2 text-accent" />
                Share Flashcard Deck
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onOpenComposerTool("code")}>
                <CodeSlash className="h-4 w-4 mr-2 text-primary" />
                Code Snippet Block
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onOpenComposerTool("session-invite")}>
                <Calendar3 className="h-4 w-4 mr-2 text-success" />
                Study Session Invite
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => imageInputRef.current?.click()}>
                <ImageIcon className="h-4 w-4 mr-2 text-text-muted" />
                Upload Image
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                <Paperclip className="h-4 w-4 mr-2 text-text-muted" />
                Attach File
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <input
            value={draft}
            onFocus={() => setComposerFocused(true)}
            onBlur={() => setComposerFocused(false)}
            onChange={(e) => {
              setDraft(e.target.value);
              onUpdateDraft(conversation.id, e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSubmit();
              }
            }}
            placeholder="Message or type /quiz, /code, /session..."
            aria-label="Write a message"
            className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-text placeholder:text-text-muted focus:outline-none"
          />

          {/* Quick Emoji */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Insert emoji"
                className="h-9 w-9 p-0 rounded-xl shrink-0"
              >
                <EmojiSmile className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="top" className="flex items-center gap-1 p-1.5 min-w-0">
              {["👍", "🔥", "🎉", "💡", "🚀", "🙌"].map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    const next = `${draft}${em}`;
                    setDraft(next);
                    onUpdateDraft(conversation.id, next);
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-base hover:bg-surface-2 cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Morphing Send / Quick Study Prompt Button */}
          {draft.trim() ? (
            <Button
              type="submit"
              disabled={sending}
              aria-label="Send message"
              className="h-10 w-10 p-0 rounded-xl shrink-0"
            >
              <SendFill className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              aria-label="Quick voice or study prompt"
              onClick={() => onOpenComposerTool("code")}
              className="h-10 w-10 p-0 rounded-xl shrink-0"
            >
              <MicFill className="h-4 w-4" />
            </Button>
          )}
        </form>
      </footer>

      {/* Image Lightbox */}
      <Dialog open={lightboxImage !== null} onOpenChange={(o) => !o && setLightboxImage(null)}>
        <DialogContent className="max-w-3xl p-2 bg-surface">
          {lightboxImage && (
            <div className="space-y-2 p-2">
              <img
                src={lightboxImage.url}
                alt={lightboxImage.name || "Full preview"}
                className="max-h-[75vh] w-full rounded-xl object-contain"
              />
              {lightboxImage.name && (
                <p className="text-center text-xs text-text-muted">{lightboxImage.name}</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
