import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useDrag } from "@use-gesture/react";
import {
  Archive,
  BarChart,
  CheckCircleFill,
  Fire,
  PeopleFill,
  PersonPlus,
  PinAngleFill,
  Search,
  SendFill,
  ShieldCheck,
  Stars,
  ThreeDotsVertical,
  VolumeMute,
  X,
} from "react-bootstrap-icons";
import { MessageSquarePlus, Sparkles } from "lucide-react";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { ProgressRing } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { StaggerItem, StaggerList } from "@/components/motion";
import {
  ChatClientState,
  ChatConnection,
  ChatConversation,
  computeRealStudyBuddyMatch,
  formatRelativeChatTime,
  getReadableMessagePreview,
  PeerUser,
} from "./ChatTypes";

export type ListTab = "chats" | "connections" | "requests";

function ConversationRow({
  conv,
  isSelected,
  isPinned,
  isMuted,
  unreadCount,
  sameCourse,
  privatePreview,
  onSelect,
  onTogglePin,
  onToggleMute,
  onArchive,
  onBlock,
}: {
  conv: ChatConversation;
  isSelected: boolean;
  isPinned: boolean;
  isMuted: boolean;
  unreadCount: number;
  sameCourse: boolean;
  privatePreview: boolean;
  onSelect: () => void;
  onTogglePin: () => void;
  onToggleMute: () => void;
  onArchive: () => void;
  onBlock: () => void;
}) {
  const { prefersReducedMotion, haptic } = usePreferences();
  const [swipeX, setSwipeX] = useState(0);

  const bindSwipe = useDrag(
    ({ active, movement: [mx], velocity: [vx], direction: [dx], event }) => {
      const pointerType = (event as PointerEvent | undefined)?.pointerType;
      if (pointerType && pointerType === "mouse") return;
      if (active) {
        setSwipeX(Math.max(-96, Math.min(96, mx * 0.85)));
      } else {
        const right = mx > 68 || (vx > 0.45 && dx > 0 && mx > 24);
        const left = mx < -68 || (vx > 0.45 && dx < 0 && mx < -24);
        setSwipeX(0);
        if (right) {
          haptic("tap");
          onTogglePin();
        } else if (left) {
          haptic("tap");
          onArchive();
        }
      }
    },
    { axis: "x", filterTaps: true, pointer: { touch: true } },
  );

  const lastText = privatePreview
    ? unreadCount > 0
      ? "New private message"
      : "Encrypted study thread"
    : getReadableMessagePreview(conv.lastMessage?.message);

  const hasProgress =
    typeof conv.peer.currentCourseProgress === "number" &&
    !Number.isNaN(conv.peer.currentCourseProgress);

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Swipe backgrounds */}
      {swipeX > 10 && (
        <div className="absolute inset-y-0 left-0 flex items-center pl-4 text-xs font-bold text-primary">
          <PinAngleFill className="h-4 w-4 mr-1" />
          {isPinned ? "Unpin" : "Pin"}
        </div>
      )}
      {swipeX < -10 && (
        <div className="absolute inset-y-0 right-0 flex items-center pr-4 text-xs font-bold text-warning">
          <Archive className="h-4 w-4 mr-1" />
          Archive
        </div>
      )}

      <div {...bindSwipe()} style={{ transform: `translateX(${swipeX}px)` }}>
        <div
          role="button"
          tabIndex={0}
          onClick={onSelect}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSelect();
            }
          }}
          className={cn(
            "group relative flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition-all cursor-pointer",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isSelected
              ? "border-primary/45 bg-primary/10 shadow-xs"
              : "border-transparent bg-surface hover:border-border hover:bg-surface-2/60",
          )}
        >
          {/* Avatar + Optional Real Course Progress Ring + Real Presence Dot */}
          <div className="relative shrink-0">
            {hasProgress ? (
              <div className="relative flex h-12 w-12 items-center justify-center">
                <ProgressRing
                  value={conv.peer.currentCourseProgress!}
                  size={48}
                  strokeWidth={3}
                  showValue={false}
                />
                <div
                  className="absolute flex h-9 w-9 items-center justify-center rounded-full font-display text-xs font-extrabold text-white"
                  style={{
                    background: `linear-gradient(135deg, ${conv.peer.colors[0] || "var(--primary)"}, ${conv.peer.colors[1] || "var(--accent)"})`,
                  }}
                >
                  {conv.peer.initials}
                </div>
              </div>
            ) : (
              <div
                className="flex h-11 w-11 items-center justify-center rounded-full font-display text-xs font-extrabold text-white"
                style={{
                  background: `linear-gradient(135deg, ${conv.peer.colors[0] || "var(--primary)"}, ${conv.peer.colors[1] || "var(--accent)"})`,
                }}
              >
                {conv.peer.initials}
              </div>
            )}

            {conv.peer.presence && (
              <span
                title={`Status: ${conv.peer.presence}`}
                className={cn(
                  "absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-surface",
                  conv.peer.presence === "online"
                    ? "bg-success"
                    : conv.peer.presence === "studying"
                      ? "bg-primary"
                      : "bg-warning",
                )}
              />
            )}
          </div>

          {/* Center info */}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate font-display text-sm font-bold text-text">
                  {conv.peer.name}
                </span>
                {isPinned && (
                  <PinAngleFill className="h-3 w-3 text-primary shrink-0" aria-label="Pinned" />
                )}
                {isMuted && (
                  <VolumeMute className="h-3 w-3 text-text-muted shrink-0" aria-label="Muted" />
                )}
              </div>
              {conv.lastMessage?.created_at && (
                <span className="shrink-0 text-[10px] font-medium text-text-muted tabular-nums">
                  {formatRelativeChatTime(conv.lastMessage.created_at)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 text-[10px] font-semibold text-text-muted">
              <span>
                {conv.peer.focusDomain} · {conv.peer.proficiency}
              </span>
              {sameCourse && (
                <span className="rounded bg-primary/12 px-1.5 py-0.5 text-[9px] font-bold text-primary">
                  Same course
                </span>
              )}
            </div>

            {conv.peer.currentCourse && (
              <p className="truncate text-[11px] font-medium text-primary">
                Studying {conv.peer.currentCourse}
              </p>
            )}

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <p className="truncate text-xs text-text-muted">{lastText}</p>
              {unreadCount > 0 && (
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-extrabold text-primary-foreground tabular-nums">
                  {unreadCount}
                </span>
              )}
            </div>
          </div>

          {/* Context menu */}
          <div
            className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity"
            onClick={(e) => e.stopPropagation()}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Conversation options for ${conv.peer.name}`}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
                >
                  <ThreeDotsVertical className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onTogglePin}>
                  {isPinned ? "Unpin chat" : "Pin chat"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onToggleMute}>
                  {isMuted ? "Unmute notifications" : "Mute notifications"}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onArchive}>Archive chat</DropdownMenuItem>
                <DropdownMenuItem onClick={onBlock} className="text-danger focus:text-danger">
                  Block user
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChatListPane({
  tab,
  onTabChange,
  searchInputRef,
  searchQuery,
  onSearchChange,
  conversations,
  peers,
  connections,
  unreadCounts,
  currentUserId,
  userTrack,
  userLevel,
  userSkills,
  userCurrentCourse,
  activeConvId,
  clientState,
  loading,
  onSelectConversation,
  onTogglePin,
  onToggleMute,
  onArchiveConversation,
  onSendConnectionRequest,
  onUpdateConnectionRequest,
  onStartChatWithPeer,
  onDisconnect,
  onBlock,
  onViewPeerAnalytics,
  onSkipDiscoverPeer,
}: {
  tab: ListTab;
  onTabChange: (t: ListTab) => void;
  searchInputRef?: React.RefObject<HTMLInputElement>;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  conversations: ChatConversation[];
  peers: PeerUser[];
  connections: ChatConnection[];
  unreadCounts: Record<string, number>;
  currentUserId: string;
  userTrack?: string | null;
  userLevel?: string | null;
  userSkills: string[];
  userCurrentCourse?: string | null;
  activeConvId?: string | null;
  clientState: ChatClientState;
  loading: boolean;
  onSelectConversation: (conv: ChatConversation) => void;
  onTogglePin: (convId: string) => void;
  onToggleMute: (convId: string) => void;
  onArchiveConversation: (convId: string) => void;
  onSendConnectionRequest: (receiverId: string) => void;
  onUpdateConnectionRequest: (
    connId: string,
    status: "accepted" | "rejected",
    senderId: string,
  ) => void;
  onStartChatWithPeer: (peer: PeerUser) => void;
  onDisconnect: (connId: string) => void;
  onBlock: (connId: string | null, peerId: string) => void;
  onViewPeerAnalytics: (peerId: string) => void;
  onSkipDiscoverPeer: (peerId: string) => void;
}) {
  const { prefersReducedMotion, haptic } = usePreferences();
  const [filterChip, setFilterChip] = useState<
    "all" | "unread" | "online" | "same-track" | "same-course"
  >("all");
  const [discoverDeckMode, setDiscoverDeckMode] = useState(false);
  const [deckDragX, setDeckDragX] = useState(0);

  const incomingRequests = useMemo(
    () =>
      connections.filter(
        (c) => c.receiver_id === currentUserId && c.status === "pending",
      ),
    [connections, currentUserId],
  );
  const outgoingRequests = useMemo(
    () =>
      connections.filter(
        (c) => c.sender_id === currentUserId && c.status === "pending",
      ),
    [connections, currentUserId],
  );
  const totalRequests = incomingRequests.length + outgoingRequests.length;

  const isSameCourse = (peer: PeerUser) =>
    Boolean(
      userCurrentCourse &&
        peer.currentCourse &&
        peer.currentCourse.toLowerCase().includes(userCurrentCourse.toLowerCase()),
    );

  // Filtered conversations
  const filteredConvs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (clientState.archivedConvIds.includes(conv.id)) return false;
      if (filterChip === "unread" && !(unreadCounts[conv.id] > 0)) return false;
      if (
        filterChip === "online" &&
        conv.peer.presence !== "online" &&
        conv.peer.presence !== "studying"
      ) {
        return false;
      }
      if (
        filterChip === "same-track" &&
        (!userTrack || conv.peer.focusDomain.toLowerCase() !== userTrack.toLowerCase())
      ) {
        return false;
      }
      if (filterChip === "same-course" && !isSameCourse(conv.peer)) return false;
      if (q) {
        const hay = `${conv.peer.name} ${conv.peer.focusDomain} ${conv.peer.currentCourse || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [conversations, clientState.archivedConvIds, filterChip, unreadCounts, userTrack, userCurrentCourse, searchQuery]);

  const pinnedConvs = filteredConvs.filter((c) => clientState.pinnedConvIds.includes(c.id));
  const regularConvs = filteredConvs.filter((c) => !clientState.pinnedConvIds.includes(c.id));

  // Discoverable / searchable peers (excluding self and blocked)
  const visiblePeers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return peers.filter((p) => {
      if (p.id === currentUserId) return false;
      const conn = connections.find(
        (c) =>
          (c.sender_id === currentUserId && c.receiver_id === p.id) ||
          (c.receiver_id === currentUserId && c.sender_id === p.id),
      );
      if (conn?.status === "blocked") return false;
      if (filterChip === "same-track" && userTrack && p.focusDomain.toLowerCase() !== userTrack.toLowerCase()) {
        return false;
      }
      if (filterChip === "same-course" && !isSameCourse(p)) return false;
      if (q) {
        const hay = `${p.name} ${p.focusDomain} ${p.proficiency} ${p.currentCourse || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [peers, currentUserId, connections, filterChip, userTrack, searchQuery]);

  // Peers available for Swipe Discover Deck (not yet connected, not skipped)
  const discoverCandidates = useMemo(() => {
    return visiblePeers.filter((p) => {
      if (clientState.skippedDiscoverPeerIds.includes(p.id)) return false;
      const conn = connections.find(
        (c) =>
          (c.sender_id === currentUserId && c.receiver_id === p.id) ||
          (c.receiver_id === currentUserId && c.sender_id === p.id),
      );
      return !conn;
    });
  }, [visiblePeers, clientState.skippedDiscoverPeerIds, connections, currentUserId]);

  const topDiscoverPeer = discoverCandidates[0] || null;

  const bindDeckDrag = useDrag(
    ({ active, movement: [mx], velocity: [vx], direction: [dx] }) => {
      if (!topDiscoverPeer) return;
      if (active) {
        setDeckDragX(Math.max(-160, Math.min(160, mx)));
      } else {
        const accept = mx > 85 || (vx > 0.5 && dx > 0 && mx > 35);
        const skip = mx < -85 || (vx > 0.5 && dx < 0 && mx < -35);
        setDeckDragX(0);
        if (accept) {
          haptic("success");
          onSendConnectionRequest(topDiscoverPeer.id);
        } else if (skip) {
          haptic("tap");
          onSkipDiscoverPeer(topDiscoverPeer.id);
        }
      }
    },
    { axis: "x", filterTaps: true },
  );

  // Mobile swipe between tabs
  const tabOrder: ListTab[] = ["chats", "connections", "requests"];
  const bindTabSwipe = useDrag(
    ({ active, movement: [mx], velocity: [vx], direction: [dx], event }) => {
      const pointerType = (event as PointerEvent | undefined)?.pointerType;
      if (pointerType !== "touch") return;
      if (active) return;
      if (Math.abs(mx) > 75 || (vx > 0.65 && Math.abs(mx) > 40)) {
        const idx = tabOrder.indexOf(tab);
        if (dx < 0 && idx < tabOrder.length - 1) onTabChange(tabOrder[idx + 1]);
        else if (dx > 0 && idx > 0) onTabChange(tabOrder[idx - 1]);
      }
    },
    { axis: "x", filterTaps: true, pointer: { touch: true } },
  );

  const tabMeta: Array<{ id: ListTab; label: string; badge: number }> = [
    { id: "chats", label: "Chats", badge: conversations.length },
    { id: "connections", label: "Connections", badge: connections.filter((c) => c.status === "accepted").length },
    { id: "requests", label: "Requests", badge: incomingRequests.length },
  ];

  return (
    <div className="flex h-full flex-col bg-surface/80">
      {/* Compact Segmented Control */}
      <div className="border-b border-border p-3 space-y-3">
        <div
          role="tablist"
          aria-label="Messenger sections"
          className="grid grid-cols-3 rounded-xl border border-border bg-surface-2/70 p-1 gap-1"
        >
          {tabMeta.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(t.id)}
                className={cn(
                  "relative flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors cursor-pointer min-h-[34px]",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active ? "text-text" : "text-text-muted hover:text-text",
                )}
              >
                {active && (
                  <motion.span
                    layoutId={prefersReducedMotion ? undefined : "chat-list-tab-pill"}
                    transition={SPRING_TOKENS.snappy}
                    className="absolute inset-0 rounded-lg bg-surface border border-border shadow-xs"
                  />
                )}
                <span className="relative z-10 truncate">{t.label}</span>
                {t.badge > 0 && (
                  <span
                    className={cn(
                      "relative z-10 rounded-full px-1.5 py-0.5 text-[9px] font-extrabold tabular-nums",
                      t.id === "requests" && incomingRequests.length > 0
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface-2 text-text-muted",
                    )}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search + Filter chips */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted"
            aria-hidden="true"
          />
          <Input
            ref={searchInputRef}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search peers, courses... ( / )"
            aria-label="Search conversations or peers"
            className="h-9 pl-8 pr-7 rounded-xl text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-text cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: "all", label: "All" },
              { id: "unread", label: "Unread" },
              { id: "same-track", label: "Same track" },
              { id: "same-course", label: "Same course" },
              { id: "online", label: "Online" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterChip(f.id)}
              className={cn(
                "shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                filterChip === f.id
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-surface text-text-muted hover:text-text",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Body */}
      <div {...bindTabSwipe()} className="flex-1 overflow-y-auto p-3 space-y-4">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 rounded-2xl border border-border p-3">
                <Skeleton className="h-11 w-11 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : tab === "chats" ? (
          filteredConvs.length === 0 ? (
            <EmptyState
              compact
              icon={<MessageSquarePlus className="h-6 w-6" />}
              title={
                conversations.length === 0
                  ? "Start studying with a peer"
                  : "No matching chats"
              }
              description={
                conversations.length === 0
                  ? "Connect with learners on your track to swap notes, run focus sessions, and challenge quizzes."
                  : "Try clearing your search or filter chips."
              }
              primaryAction={
                conversations.length === 0
                  ? { label: "Find a study partner", onClick: () => onTabChange("connections") }
                  : {
                      label: "Reset filters",
                      onClick: () => {
                        setFilterChip("all");
                        onSearchChange("");
                      },
                    }
              }
            />
          ) : (
            <div className="space-y-4">
              {pinnedConvs.length > 0 && (
                <div className="space-y-1.5">
                  <span className="px-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Pinned
                  </span>
                  {pinnedConvs.map((c) => (
                    <ConversationRow
                      key={c.id}
                      conv={c}
                      isSelected={c.id === activeConvId}
                      isPinned={true}
                      isMuted={clientState.mutedConvIds.includes(c.id)}
                      unreadCount={unreadCounts[c.id] || 0}
                      sameCourse={isSameCourse(c.peer)}
                      privatePreview={clientState.privacy.privateNotifications}
                      onSelect={() => onSelectConversation(c)}
                      onTogglePin={() => onTogglePin(c.id)}
                      onToggleMute={() => onToggleMute(c.id)}
                      onArchive={() => onArchiveConversation(c.id)}
                      onBlock={() => onBlock(null, c.peer.id)}
                    />
                  ))}
                </div>
              )}

              {regularConvs.length > 0 && (
                <StaggerList className="space-y-1.5">
                  {pinnedConvs.length > 0 && (
                    <span className="px-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      All Conversations
                    </span>
                  )}
                  {regularConvs.map((c) => (
                    <StaggerItem key={c.id}>
                      <ConversationRow
                        conv={c}
                        isSelected={c.id === activeConvId}
                        isPinned={false}
                        isMuted={clientState.mutedConvIds.includes(c.id)}
                        unreadCount={unreadCounts[c.id] || 0}
                        sameCourse={isSameCourse(c.peer)}
                        privatePreview={clientState.privacy.privateNotifications}
                        onSelect={() => onSelectConversation(c)}
                        onTogglePin={() => onTogglePin(c.id)}
                        onToggleMute={() => onToggleMute(c.id)}
                        onArchive={() => onArchiveConversation(c.id)}
                        onBlock={() => onBlock(null, c.peer.id)}
                      />
                    </StaggerItem>
                  ))}
                </StaggerList>
              )}
            </div>
          )
        ) : tab === "connections" ? (
          <div className="space-y-3">
            {/* Discover Swipe Deck Toggle */}
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
                {discoverDeckMode ? "Discover Deck" : `Peers (${visiblePeers.length})`}
              </span>
              <Button
                size="xs"
                variant={discoverDeckMode ? "default" : "outline"}
                onClick={() => setDiscoverDeckMode((d) => !d)}
                className="h-7 rounded-lg gap-1 text-[11px]"
              >
                <Sparkles className="h-3 w-3" />
                <span>{discoverDeckMode ? "List View" : "Swipe Discover"}</span>
              </Button>
            </div>

            {discoverDeckMode ? (
              topDiscoverPeer ? (
                <div className="space-y-3">
                  <div {...bindDeckDrag()}>
                    <motion.div
                      animate={{ x: deckDragX, rotate: deckDragX * 0.04 }}
                      transition={SPRING_TOKENS.snappy}
                      className="rounded-[22px] border border-primary/30 bg-surface p-5 shadow-md space-y-4 cursor-grab active:cursor-grabbing select-none"
                    >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-full font-display text-sm font-extrabold text-white shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${topDiscoverPeer.colors[0]}, ${topDiscoverPeer.colors[1]})`,
                        }}
                      >
                        {topDiscoverPeer.initials}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-display text-base font-bold text-text truncate">
                          {topDiscoverPeer.name}
                        </h4>
                        <p className="text-xs text-text-muted">
                          {topDiscoverPeer.focusDomain} · {topDiscoverPeer.proficiency}
                        </p>
                      </div>
                      {(() => {
                        const match = computeRealStudyBuddyMatch(
                          userTrack,
                          userLevel,
                          userSkills,
                          topDiscoverPeer,
                        );
                        return match ? (
                          <Badge variant="success" size="sm">
                            {match.pct}% match
                          </Badge>
                        ) : null;
                      })()}
                    </div>

                    {topDiscoverPeer.currentCourse && (
                      <div className="rounded-xl bg-surface-2/70 px-3 py-2 text-xs text-text">
                        <span className="font-semibold text-primary">Currently studying: </span>
                        {topDiscoverPeer.currentCourse}
                      </div>
                    )}

                    <div className="rounded-xl border border-primary/20 bg-primary/8 px-3 py-2 text-xs text-text">
                      <Stars className="inline h-3.5 w-3.5 text-primary mr-1" />
                      <strong>Icebreaker:</strong> Ask about their{" "}
                      {topDiscoverPeer.focusDomain} project or invite them to a 25-min focus sprint!
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <Button
                        variant="outline"
                        onClick={() => onSkipDiscoverPeer(topDiscoverPeer.id)}
                        className="h-10 rounded-xl"
                      >
                        Skip
                      </Button>
                      <Button
                        onClick={() => onSendConnectionRequest(topDiscoverPeer.id)}
                        className="h-10 rounded-xl gap-1.5"
                      >
                        <PersonPlus className="h-3.5 w-3.5" />
                        <span>Connect</span>
                      </Button>
                    </div>
                    </motion.div>
                  </div>
                  <p className="text-center text-[11px] text-text-muted">
                    Drag right to connect, left to skip ({discoverCandidates.length} left)
                  </p>
                </div>
              ) : (
                <EmptyState
                  compact
                  icon={<PeopleFill className="h-5 w-5" />}
                  title="You’ve reviewed all suggested peers"
                  description="Switch back to List view to message existing study buddies."
                  primaryAction={{
                    label: "Back to List",
                    onClick: () => setDiscoverDeckMode(false),
                  }}
                />
              )
            ) : visiblePeers.length === 0 ? (
              <EmptyState
                compact
                icon={<PeopleFill className="h-5 w-5" />}
                title="No peers found"
                description="Try clearing filters to discover study partners across EduSync."
              />
            ) : (
              visiblePeers.map((p) => {
                const conn = connections.find(
                  (c) =>
                    (c.sender_id === currentUserId && c.receiver_id === p.id) ||
                    (c.receiver_id === currentUserId && c.sender_id === p.id),
                );
                const match = computeRealStudyBuddyMatch(
                  userTrack,
                  userLevel,
                  userSkills,
                  p,
                );

                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-border bg-surface p-3.5 space-y-2.5 hover:border-primary/35 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className="flex h-10 w-10 items-center justify-center rounded-full font-display text-xs font-extrabold text-white shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${p.colors[0]}, ${p.colors[1]})`,
                          }}
                        >
                          {p.initials}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-display text-sm font-bold text-text">
                              {p.name}
                            </span>
                            {match && (
                              <Badge variant="subtle" size="sm">
                                {match.pct}% match
                              </Badge>
                            )}
                          </div>
                          <p className="text-[11px] text-text-muted">
                            {p.focusDomain} · {p.proficiency}
                          </p>
                        </div>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={`Options for ${p.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
                          >
                            <ThreeDotsVertical className="h-3.5 w-3.5" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => onViewPeerAnalytics(p.id)}>
                            <BarChart className="h-3.5 w-3.5 mr-2" />
                            View analytics
                          </DropdownMenuItem>
                          {conn?.status === "accepted" && (
                            <DropdownMenuItem
                              onClick={() => onDisconnect(conn.id)}
                              className="text-danger focus:text-danger"
                            >
                              Disconnect
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            onClick={() => onBlock(conn?.id || null, p.id)}
                            className="text-warning focus:text-warning"
                          >
                            Block peer
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {p.currentCourse && (
                      <p className="truncate text-xs text-text-muted">
                        Course: <span className="text-text font-medium">{p.currentCourse}</span>
                      </p>
                    )}

                    {match && match.sharedSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {match.sharedSkills.slice(0, 3).map((sk) => (
                          <Badge key={sk} variant="outline" size="sm">
                            {sk}
                          </Badge>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      {!conn ? (
                        <Button
                          size="xs"
                          onClick={() => onSendConnectionRequest(p.id)}
                          className="h-8 rounded-lg gap-1"
                        >
                          <PersonPlus className="h-3 w-3" />
                          <span>Connect</span>
                        </Button>
                      ) : conn.status === "accepted" ? (
                        <Button
                          size="xs"
                          variant="success"
                          onClick={() => onStartChatWithPeer(p)}
                          className="h-8 rounded-lg gap-1"
                        >
                          <SendFill className="h-3 w-3" />
                          <span>Message</span>
                        </Button>
                      ) : conn.status === "pending" ? (
                        conn.sender_id === currentUserId ? (
                          <Badge variant="outline" size="sm">
                            Request Sent
                          </Badge>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <Button
                              size="xs"
                              variant="success"
                              onClick={() =>
                                onUpdateConnectionRequest(conn.id, "accepted", conn.sender_id)
                              }
                              className="h-8 rounded-lg"
                            >
                              Accept
                            </Button>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                onUpdateConnectionRequest(conn.id, "rejected", conn.sender_id)
                              }
                              className="h-8 rounded-lg"
                            >
                              Decline
                            </Button>
                          </div>
                        )
                      ) : (
                        <Badge variant="outline" size="sm">
                          Declined
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          /* Requests Tab */
          <div className="space-y-4">
            {totalRequests === 0 ? (
              <EmptyState
                compact
                icon={<ShieldCheck className="h-5 w-5" />}
                title="No pending requests"
                description="Incoming and outgoing study partner invites appear here."
                primaryAction={{
                  label: "Discover study partners",
                  onClick: () => onTabChange("connections"),
                }}
              />
            ) : (
              <>
                {incomingRequests.length > 0 && (
                  <div className="space-y-2">
                    <span className="px-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      Incoming ({incomingRequests.length})
                    </span>
                    {incomingRequests.map((conn) => {
                      const sender = peers.find((p) => p.id === conn.sender_id);
                      if (!sender) return null;
                      return (
                        <motion.div
                          key={conn.id}
                          layout={!prefersReducedMotion}
                          className="rounded-2xl border border-primary/25 bg-surface p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className="flex h-10 w-10 items-center justify-center rounded-full font-display text-xs font-extrabold text-white shrink-0"
                              style={{
                                background: `linear-gradient(135deg, ${sender.colors[0]}, ${sender.colors[1]})`,
                              }}
                            >
                              {sender.initials}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-display text-sm font-bold text-text truncate">
                                {sender.name}
                              </p>
                              <p className="text-[11px] text-text-muted">
                                {sender.focusDomain} · {sender.proficiency}
                              </p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <Button
                              size="xs"
                              variant="success"
                              onClick={() =>
                                onUpdateConnectionRequest(conn.id, "accepted", conn.sender_id)
                              }
                              className="h-8 rounded-lg gap-1"
                            >
                              <CheckCircleFill className="h-3 w-3" />
                              <span>Accept</span>
                            </Button>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() =>
                                onUpdateConnectionRequest(conn.id, "rejected", conn.sender_id)
                              }
                              className="h-8 rounded-lg"
                            >
                              Decline
                            </Button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}

                {outgoingRequests.length > 0 && (
                  <div className="space-y-2">
                    <span className="px-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                      Sent ({outgoingRequests.length})
                    </span>
                    {outgoingRequests.map((conn) => {
                      const receiver = peers.find((p) => p.id === conn.receiver_id);
                      if (!receiver) return null;
                      return (
                        <div
                          key={conn.id}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-surface p-3"
                        >
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-text truncate">
                              {receiver.name}
                            </p>
                            <p className="text-[11px] text-text-muted">
                              {receiver.focusDomain} · {receiver.proficiency}
                            </p>
                          </div>
                          <Badge variant="outline" size="sm">
                            Pending
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
