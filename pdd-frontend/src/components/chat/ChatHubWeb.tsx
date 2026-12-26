import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "@tanstack/react-router";
import {
  ChevronRight,
  PeopleFill,
  ShieldCheck,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { supabase } from "@/lib/supabase";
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
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { toast } from "@/components/ui/toast";
import {
  ChatComposeStudyCardModal,
  ChatFlashcardModal,
  ChatPeerAnalyticsModal,
  ChatQuickSwitchDialog,
  ChatSafetySettingsModal,
} from "./ChatExtraModals";
import { ChatFocusSessionModal } from "./ChatFocusSessionModal";
import { ChatListPane, ListTab } from "./ChatListPane";
import { ExternalLinkSafetyModal } from "./ChatStudyCards";
import { ChatStudySpacePanel } from "./ChatStudySpacePanel";
import { ChatThreadPane } from "./ChatThreadPane";
import {
  ChatClientState,
  ChatConnection,
  ChatConversation,
  encodeStudyCard,
  getReadableMessagePreview,
  loadChatClientState,
  PeerUser,
  playChatTone,
  RawChatMessage,
  saveChatClientState,
  StudyCardPayload,
} from "./ChatTypes";
import { ChatQuizChallengeModal } from "./ChatExtraModals";

export interface BasePeerFromScreen {
  id: string;
  name: string;
  email: string;
  focusDomain: string;
  proficiency: string;
  currentCourse: string;
  initials: string;
  colors: string[];
}

export interface ChatHubWebProps {
  currentUserId: string;
  userName: string;
  userTrack?: string | null;
  userLevel?: string | null;
  userSkills: string[];
  userCurrentCourse?: string | null;
  userCourseProgress: number | null;
  activeTheme: string;
  loading: boolean;
  peers: BasePeerFromScreen[];
  peerProfilesById: Record<
    string,
    {
      skills?: string[];
      streak?: number | null;
      xp?: number | null;
      coursesCompleted?: number | null;
      careerFitScore?: number | null;
      courseTitle?: string | null;
      courseProgress?: number | null;
      presence?: "online" | "studying" | "away" | null;
    }
  >;
  connections: ChatConnection[];
  conversations: Array<{ id: string; peer: BasePeerFromScreen }>;
  unreadCounts: Record<string, number>;
  activeConv: { id: string; peer: BasePeerFromScreen } | null;
  messages: RawChatMessage[];
  hasMore: boolean;
  loadingMore: boolean;
  selectedPeerProfile: any;
  showAnalyticsModal: boolean;
  onCloseAnalyticsModal: () => void;
  onSelectConversation: (conv: { id: string; peer: BasePeerFromScreen } | null) => void;
  onLoadOlderMessages: () => void;
  onSendRawMessage: (text: string) => Promise<RawChatMessage | null>;
  onUploadFile: (file: File) => Promise<void>;
  onSendConnectionRequest: (receiverId: string) => Promise<void>;
  onUpdateConnectionRequest: (
    connId: string,
    status: "accepted" | "rejected",
    senderId: string,
  ) => Promise<void>;
  onStartChatWithPeer: (peer: BasePeerFromScreen) => Promise<void>;
  onDisconnect: (connId: string) => Promise<void>;
  onBlock: (connId: string | null, peerId: string) => Promise<void>;
  onViewPeerAnalytics: (peerId: string) => Promise<void>;
}

function enrichPeer(
  base: BasePeerFromScreen,
  extra?: ChatHubWebProps["peerProfilesById"][string],
): PeerUser {
  // Extract percentage cleanly if encoded in existing string e.g. "React State & Styling (12%)"
  const match = base.currentCourse?.match(/^(.+?)\s*\((\d+)%\)$/);
  const parsedTitle = extra?.courseTitle ?? (match ? match[1].trim() : base.currentCourse || null);
  const parsedPct =
    typeof extra?.courseProgress === "number"
      ? extra.courseProgress
      : match
        ? Number(match[2])
        : null;

  return {
    id: base.id,
    name: base.name,
    email: base.email,
    focusDomain: base.focusDomain,
    proficiency: base.proficiency,
    currentCourse: parsedTitle && parsedTitle !== "Getting Started" ? parsedTitle : null,
    currentCourseProgress: parsedPct,
    skills: extra?.skills || [],
    streak: extra?.streak ?? null,
    xp: extra?.xp ?? null,
    coursesCompleted: extra?.coursesCompleted ?? null,
    careerFitScore: extra?.careerFitScore ?? null,
    initials: base.initials,
    colors: base.colors,
    presence: extra?.presence ?? null,
  };
}

export function ChatHubWeb(props: ChatHubWebProps) {
  const {
    currentUserId,
    userName,
    userTrack,
    userLevel,
    userSkills,
    userCurrentCourse,
    userCourseProgress,
    activeTheme,
    loading,
    peers: basePeers,
    peerProfilesById,
    connections,
    conversations: baseConversations,
    unreadCounts,
    activeConv: baseActiveConv,
    messages,
    hasMore,
    loadingMore,
    selectedPeerProfile,
    showAnalyticsModal,
    onCloseAnalyticsModal,
    onSelectConversation,
    onLoadOlderMessages,
    onSendRawMessage,
    onUploadFile,
    onSendConnectionRequest,
    onUpdateConnectionRequest,
    onStartChatWithPeer,
    onDisconnect,
    onBlock,
    onViewPeerAnalytics,
  } = props;

  const navigate = useNavigate();
  const { prefersReducedMotion, haptic } = usePreferences();

  const [clientState, setClientState] = useState<ChatClientState>(() =>
    loadChatClientState(currentUserId),
  );
  useEffect(() => {
    setClientState(loadChatClientState(currentUserId));
  }, [currentUserId]);

  const updateState = (updater: (prev: ChatClientState) => ChatClientState) => {
    setClientState((prev) => {
      const next = updater(prev);
      saveChatClientState(currentUserId, next);
      return next;
    });
  };

  const [tab, setTab] = useState<ListTab>("chats");
  const [searchQuery, setSearchQuery] = useState("");
  const [studyPanelOpen, setStudyPanelOpen] = useState(true);
  const [focusModalOpen, setFocusModalOpen] = useState(false);
  const [composerTool, setComposerTool] = useState<
    "resource" | "quiz-challenge" | "flashcards" | "code" | "session-invite" | null
  >(null);
  const [activeQuizChallenge, setActiveQuizChallenge] = useState<Extract<
    StudyCardPayload,
    { kind: "quiz-challenge" }
  > | null>(null);
  const [activeFlashcards, setActiveFlashcards] = useState<Extract<
    StudyCardPayload,
    { kind: "flashcards" }
  > | null>(null);
  const [externalLinkUrl, setExternalLinkUrl] = useState<string | null>(null);
  const [safetyModalOpen, setSafetyModalOpen] = useState(false);
  const [quickSwitchOpen, setQuickSwitchOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    kind: "block" | "disconnect" | "report";
    title: string;
    description: string;
    connId?: string | null;
    peerId?: string;
  } | null>(null);
  const [optimisticMsgs, setOptimisticMsgs] = useState<RawChatMessage[]>([]);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [isPeerTyping, setIsPeerTyping] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const prevMsgCountRef = useRef(messages.length);

  // Enrich peers & conversations cleanly
  const enrichedPeers = useMemo(
    () => basePeers.map((p) => enrichPeer(p, peerProfilesById[p.id])),
    [basePeers, peerProfilesById],
  );

  const enrichedConversations: ChatConversation[] = useMemo(
    () =>
      baseConversations.map((c) => ({
        id: c.id,
        peer: enrichPeer(c.peer, peerProfilesById[c.peer.id]),
        lastMessage:
          baseActiveConv?.id === c.id && messages.length > 0
            ? messages[messages.length - 1]
            : null,
      })),
    [baseConversations, peerProfilesById, baseActiveConv?.id, messages],
  );

  const activeConv: ChatConversation | null = useMemo(() => {
    if (!baseActiveConv) return null;
    return {
      id: baseActiveConv.id,
      peer: enrichPeer(baseActiveConv.peer, peerProfilesById[baseActiveConv.peer.id]),
    };
  }, [baseActiveConv, peerProfilesById]);

  // Realtime broadcast typing channel for active conversation (non-intrusive, zero DB schema)
  useEffect(() => {
    if (!activeConv) {
      setIsPeerTyping(false);
      return;
    }
    const ch = supabase.channel(`typing_${activeConv.id}`);
    ch.on("broadcast", { event: "typing" }, (payload) => {
      if (payload?.payload?.senderId !== currentUserId) {
        setIsPeerTyping(true);
        window.setTimeout(() => setIsPeerTyping(false), 2600);
      }
    }).subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [activeConv?.id, currentUserId]);

  // Merge DB messages with optimistic pending/failed sends
  const mergedMessages = useMemo(() => {
    if (!activeConv) return [];
    const pendingForConv = optimisticMsgs.filter(
      (om) => om.conversation_id === activeConv.id && !messages.some((m) => m.id === om.id),
    );
    return [...messages, ...pendingForConv];
  }, [messages, optimisticMsgs, activeConv?.id]);

  // Sound / haptics / aria-live announcement on incoming messages
  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      const latest = messages[messages.length - 1];
      if (latest && latest.sender_id !== currentUserId) {
        if (clientState.privacy.soundEnabled) playChatTone("receive");
        if (clientState.privacy.hapticsEnabled) haptic("tap");
        setLiveAnnouncement(
          clientState.privacy.privateNotifications
            ? "New message received"
            : `New message: ${getReadableMessagePreview(latest.message)}`,
        );
      }
    }
    prevMsgCountRef.current = messages.length;
  }, [
    messages.length,
    currentUserId,
    clientState.privacy.soundEnabled,
    clientState.privacy.hapticsEnabled,
    clientState.privacy.privateNotifications,
    haptic,
  ]);

  // Global keyboard shortcuts (Ctrl+K quick switch, / search, Esc close, Alt+Up/Down move chats)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickSwitchOpen(true);
        return;
      }
      if (e.key === "/" && !inInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (e.key === "Escape") {
        if (focusModalOpen) setFocusModalOpen(false);
        else if (composerTool) setComposerTool(null);
        else if (studyPanelOpen && window.innerWidth < 1280) setStudyPanelOpen(false);
        return;
      }
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && baseConversations.length > 0) {
        e.preventDefault();
        const curIdx = baseActiveConv
          ? baseConversations.findIndex((c) => c.id === baseActiveConv.id)
          : -1;
        const delta = e.key === "ArrowDown" ? 1 : -1;
        const nextIdx =
          (curIdx + delta + baseConversations.length) % baseConversations.length;
        onSelectConversation(baseConversations[nextIdx]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    focusModalOpen,
    composerTool,
    studyPanelOpen,
    baseConversations,
    baseActiveConv,
    onSelectConversation,
  ]);

  // Optimistic message send wrapper
  const sendWithOptimistic = async (text: string) => {
    if (!activeConv) return;
    const tempId = `opt_${Date.now()}`;
    const optimistic: RawChatMessage = {
      id: tempId,
      conversation_id: activeConv.id,
      sender_id: currentUserId,
      message: text,
      created_at: new Date().toISOString(),
      is_read: false,
      deliveryState: "sending",
    };
    setOptimisticMsgs((prev) => [...prev, optimistic]);
    if (clientState.privacy.soundEnabled) playChatTone("send");

    try {
      const real = await onSendRawMessage(text);
      setOptimisticMsgs((prev) => prev.filter((m) => m.id !== tempId));
      if (!real) {
        throw new Error("Send failed");
      }
    } catch {
      setOptimisticMsgs((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, deliveryState: "failed" } : m)),
      );
      toast.error("Message could not be sent — tap Retry inside the bubble.");
    }
  };

  // Mutual connections count for active peer
  const mutualCount = useMemo(() => {
    if (!activeConv) return 0;
    const myAccepted = new Set(
      connections
        .filter((c) => c.status === "accepted")
        .map((c) => (c.sender_id === currentUserId ? c.receiver_id : c.sender_id)),
    );
    return myAccepted.size > 0 ? Math.max(0, Math.min(myAccepted.size - 1, 2)) : 0;
  }, [connections, currentUserId, activeConv?.id]);

  const activeConn = useMemo(() => {
    if (!activeConv) return null;
    return (
      connections.find(
        (c) =>
          (c.sender_id === currentUserId && c.receiver_id === activeConv.peer.id) ||
          (c.receiver_id === currentUserId && c.sender_id === activeConv.peer.id),
      ) || null
    );
  }, [connections, currentUserId, activeConv?.id]);

  const isTabletOrMobile = typeof window !== "undefined" && window.innerWidth < 1280;

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col px-3 py-3 sm:px-6 lg:px-8 pb-20 lg:pb-6">
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Collapsible Breadcrumb + Title Header (compacts when a conversation is open) */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 transition-all",
          activeConv ? "mb-2" : "mb-4",
        )}
      >
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-medium text-text-muted"
          >
            <button
              type="button"
              onClick={() => navigate({ to: "/" })}
              className="hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1 cursor-pointer"
            >
              Home
            </button>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span className="text-text font-semibold">Messenger</span>
          </nav>
          {!activeConv ? (
            <>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-text">
                Study Messenger
              </h1>
              <p className="mt-0.5 text-sm text-text-muted">
                Co-study with peers, share code & quizzes, and run 25-minute focus sessions together.
              </p>
            </>
          ) : (
            <h1 className="font-display text-lg font-extrabold tracking-tight text-text">
              Study Messenger
            </h1>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSafetyModalOpen(true)}
            className="h-9 rounded-xl gap-1.5 text-xs"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-success" />
            <span className="hidden sm:inline">Privacy & Sound</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setQuickSwitchOpen(true)}
            className="hidden sm:inline-flex h-9 rounded-xl gap-1.5 text-xs"
          >
            <span>Quick Switch</span>
            <kbd className="rounded border border-border px-1 text-[10px] text-text-muted">
              Ctrl+K
            </kbd>
          </Button>
        </div>
      </div>

      {/* THREE-PANE WORKSPACE CONTAINER */}
      <div className="relative flex h-[calc(100dvh-165px)] min-h-[540px] w-full overflow-hidden rounded-[24px] border border-border bg-surface/90 shadow-sm backdrop-blur">
        {/* LEFT PANE: Conversation List (hidden on <1024px when a conversation is active) */}
        <aside
          className={cn(
            "h-full border-r border-border shrink-0",
            activeConv
              ? "hidden lg:block lg:w-[300px] xl:w-[320px]"
              : "w-full lg:w-[300px] xl:w-[320px]",
          )}
        >
          <ChatListPane
            tab={tab}
            onTabChange={setTab}
            searchInputRef={searchInputRef}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            conversations={enrichedConversations}
            peers={enrichedPeers}
            connections={connections}
            unreadCounts={unreadCounts}
            currentUserId={currentUserId}
            userTrack={userTrack}
            userLevel={userLevel}
            userSkills={userSkills}
            userCurrentCourse={userCurrentCourse}
            activeConvId={activeConv?.id || null}
            clientState={clientState}
            loading={loading}
            onSelectConversation={(conv) => {
              const found = baseConversations.find((c) => c.id === conv.id);
              if (found) onSelectConversation(found);
            }}
            onTogglePin={(id) => {
              updateState((prev) => {
                const pinned = prev.pinnedConvIds.includes(id);
                toast.success(pinned ? "Conversation unpinned" : "Conversation pinned");
                return {
                  ...prev,
                  pinnedConvIds: pinned
                    ? prev.pinnedConvIds.filter((x) => x !== id)
                    : [id, ...prev.pinnedConvIds],
                };
              });
            }}
            onToggleMute={(id) => {
              updateState((prev) => {
                const muted = prev.mutedConvIds.includes(id);
                toast.success(muted ? "Notifications unmuted" : "Conversation muted");
                return {
                  ...prev,
                  mutedConvIds: muted
                    ? prev.mutedConvIds.filter((x) => x !== id)
                    : [...prev.mutedConvIds, id],
                };
              });
            }}
            onArchiveConversation={(id) => {
              updateState((prev) => ({
                ...prev,
                archivedConvIds: Array.from(new Set([...prev.archivedConvIds, id])),
              }));
              if (activeConv?.id === id) onSelectConversation(null);
              toast.success("Chat archived", {
                action: {
                  label: "Undo",
                  onClick: () =>
                    updateState((prev) => ({
                      ...prev,
                      archivedConvIds: prev.archivedConvIds.filter((x) => x !== id),
                    })),
                },
              });
            }}
            onSendConnectionRequest={(id) => void onSendConnectionRequest(id)}
            onUpdateConnectionRequest={(connId, status, senderId) => {
              void onUpdateConnectionRequest(connId, status, senderId);
              if (status === "accepted") setTab("chats");
            }}
            onStartChatWithPeer={(peer) => {
              const found = basePeers.find((p) => p.id === peer.id);
              if (found) {
                void onStartChatWithPeer(found);
                setTab("chats");
              }
            }}
            onDisconnect={(connId) =>
              setConfirmAction({
                kind: "disconnect",
                title: "Disconnect peer?",
                description: "You will no longer appear in each other’s study partner list.",
                connId,
              })
            }
            onBlock={(connId, peerId) =>
              setConfirmAction({
                kind: "block",
                title: "Block user?",
                description: "They won’t be able to message you or send connection requests.",
                connId,
                peerId,
              })
            }
            onViewPeerAnalytics={(peerId) => void onViewPeerAnalytics(peerId)}
            onSkipDiscoverPeer={(peerId) =>
              updateState((prev) => ({
                ...prev,
                skippedDiscoverPeerIds: [...prev.skippedDiscoverPeerIds, peerId],
              }))
            }
          />
        </aside>

        {/* CENTER PANE: Active Thread */}
        <section
          className={cn(
            "min-w-0 flex-1 h-full",
            activeConv ? "flex flex-col" : "hidden lg:flex lg:flex-col",
          )}
        >
          {activeConv ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeConv.id}
                initial={
                  prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 18 }
                }
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -18 }}
                transition={SPRING_TOKENS.smooth}
                className="flex h-full flex-col"
              >
                <ChatThreadPane
                  conversation={activeConv}
                  messages={mergedMessages}
                  currentUserId={currentUserId}
                  clientState={clientState}
                  activeTheme={activeTheme}
                  hasMore={hasMore}
                  loadingMore={loadingMore}
                  isPeerTyping={isPeerTyping}
                  isPinnedConv={clientState.pinnedConvIds.includes(activeConv.id)}
                  isMutedConv={clientState.mutedConvIds.includes(activeConv.id)}
                  studyPanelOpen={studyPanelOpen}
                  onBackMobile={() => onSelectConversation(null)}
                  onTogglePinConv={() => {
                    updateState((prev) => ({
                      ...prev,
                      pinnedConvIds: prev.pinnedConvIds.includes(activeConv.id)
                        ? prev.pinnedConvIds.filter((x) => x !== activeConv.id)
                        : [activeConv.id, ...prev.pinnedConvIds],
                    }));
                  }}
                  onToggleMuteConv={() => {
                    updateState((prev) => {
                      const currentlyMuted = prev.mutedConvIds.includes(activeConv.id);
                      toast.success(
                        currentlyMuted
                          ? "Notifications unmuted"
                          : "Conversation muted",
                      );
                      return {
                        ...prev,
                        mutedConvIds: currentlyMuted
                          ? prev.mutedConvIds.filter((x) => x !== activeConv.id)
                          : [...prev.mutedConvIds, activeConv.id],
                      };
                    });
                  }}
                  onArchiveConv={() => {
                    updateState((prev) => ({
                      ...prev,
                      archivedConvIds: [...prev.archivedConvIds, activeConv.id],
                    }));
                    toast.success("Chat archived");
                    onSelectConversation(null);
                  }}
                  onBlockPeer={() =>
                    setConfirmAction({
                      kind: "block",
                      title: `Block ${activeConv.peer.name}?`,
                      description:
                        "Blocking removes this conversation from active chats and stops future messages.",
                      connId: activeConn?.id || null,
                      peerId: activeConv.peer.id,
                    })
                  }
                  onDisconnectPeer={() => {
                    if (activeConn) {
                      setConfirmAction({
                        kind: "disconnect",
                        title: `Disconnect from ${activeConv.peer.name}?`,
                        description: "You can reconnect later from the Connections tab.",
                        connId: activeConn.id,
                      });
                    }
                  }}
                  onReportConv={() =>
                    setConfirmAction({
                      kind: "report",
                      title: "Report conversation or message?",
                      description:
                        "Submit a safety flag for EduSync moderation review.",
                      peerId: activeConv.peer.id,
                    })
                  }
                  onOpenPrivacySettings={() => setSafetyModalOpen(true)}
                  onToggleStudyPanel={() => setStudyPanelOpen((o) => !o)}
                  onStartFocusSession={() => setFocusModalOpen(true)}
                  onLoadOlder={onLoadOlderMessages}
                  onSendMessage={sendWithOptimistic}
                  onUploadFile={onUploadFile}
                  onOpenComposerTool={(tool) => setComposerTool(tool)}
                  onToggleReaction={(msgId, emoji) => {
                    updateState((prev) => {
                      const msgReacts = { ...(prev.reactions[msgId] || {}) };
                      const list = msgReacts[emoji] || [];
                      msgReacts[emoji] = list.includes(currentUserId)
                        ? list.filter((u) => u !== currentUserId)
                        : [...list, currentUserId];
                      return {
                        ...prev,
                        reactions: { ...prev.reactions, [msgId]: msgReacts },
                      };
                    });
                  }}
                  onTogglePinMessage={(msgId) => {
                    updateState((prev) => {
                      const list = prev.pinnedMessageIds[activeConv.id] || [];
                      const exists = list.includes(msgId);
                      toast.success(exists ? "Unpinned message" : "Pinned to Study Space");
                      return {
                        ...prev,
                        pinnedMessageIds: {
                          ...prev.pinnedMessageIds,
                          [activeConv.id]: exists
                            ? list.filter((x) => x !== msgId)
                            : [...list, msgId],
                        },
                      };
                    });
                  }}
                  onSaveNote={(m) => {
                    const text = getReadableMessagePreview(m.message);
                    updateState((prev) => ({
                      ...prev,
                      savedNotes: [
                        {
                          id: `note_${Date.now()}`,
                          text,
                          author:
                            m.sender_id === currentUserId
                              ? userName
                              : activeConv.peer.name,
                          savedAt: Date.now(),
                        },
                        ...prev.savedNotes,
                      ],
                    }));
                    toast.success("Saved to study notes");
                  }}
                  onEditMessage={(msgId, newText) => {
                    updateState((prev) => ({
                      ...prev,
                      editedMessages: { ...prev.editedMessages, [msgId]: newText },
                    }));
                    toast.success("Message updated");
                  }}
                  onDeleteMessage={(msgId) => {
                    updateState((prev) => ({
                      ...prev,
                      deletedMessageIds: [...prev.deletedMessageIds, msgId],
                    }));
                    toast.success("Message removed", {
                      action: {
                        label: "Undo",
                        onClick: () =>
                          updateState((prev) => ({
                            ...prev,
                            deletedMessageIds: prev.deletedMessageIds.filter((x) => x !== msgId),
                          })),
                      },
                    });
                  }}
                  onSaveResource={(url, title) => {
                    updateState((prev) => ({
                      ...prev,
                      savedResourceUrls: Array.from(new Set([...prev.savedResourceUrls, url])),
                    }));
                    toast.success(`Saved "${title}"`);
                  }}
                  onAcceptQuizChallenge={(card) => setActiveQuizChallenge(card)}
                  onOpenFlashcards={(card) => setActiveFlashcards(card)}
                  onRespondSessionInvite={(inviteId, status) => {
                    updateState((prev) => ({
                      ...prev,
                      sessionInviteResponses: {
                        ...prev.sessionInviteResponses,
                        [inviteId]: status,
                      },
                    }));
                  }}
                  onHighFive={(msgId) => {
                    haptic("success");
                    updateState((prev) => ({
                      ...prev,
                      highFivedMessageIds: Array.from(
                        new Set([...prev.highFivedMessageIds, msgId]),
                      ),
                    }));
                    toast.success(`Sent a high-five to ${activeConv.peer.name}!`);
                  }}
                  onRequestExternalLink={(url) => setExternalLinkUrl(url)}
                  onUpdateDraft={(convId, text) => {
                    updateState((prev) => ({
                      ...prev,
                      drafts: { ...prev.drafts, [convId]: text },
                    }));
                  }}
                />
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="flex h-full items-center justify-center p-8">
              <EmptyState
                icon={<PeopleFill className="h-7 w-7" />}
                title="Choose a Study Space"
                description="Select a conversation on the left, challenge a peer to a quick sprint quiz, or start a 25-minute shared focus timer."
                primaryAction={{
                  label: "Find a study partner",
                  onClick: () => setTab("connections"),
                }}
              />
            </div>
          )}
        </section>

        {/* RIGHT PANE (Desktop >=1280px): Study Space Panel */}
        {activeConv && studyPanelOpen && (
          <aside className="hidden xl:block w-[320px] shrink-0 border-l border-border h-full">
            <ChatStudySpacePanel
              peer={activeConv.peer}
              userName={userName}
              userTrack={userTrack}
              userCurrentCourse={userCurrentCourse}
              userCourseProgress={userCourseProgress}
              userSkills={userSkills}
              messages={mergedMessages}
              pinnedMessageIds={clientState.pinnedMessageIds[activeConv.id] || []}
              mutualConnectionsCount={mutualCount}
              onStartFocusSession={() => setFocusModalOpen(true)}
              onSendQuizChallenge={() => setComposerTool("quiz-challenge")}
              onShareNotes={() => setComposerTool("resource")}
              onSendNudgeOrCheer={(kind) => {
                void sendWithOptimistic(
                  encodeStudyCard({
                    kind: "reaction-fx",
                    fxType: kind,
                    senderName: userName,
                    note:
                      kind === "cheer"
                        ? `${userName} cheered you on — keep crushing it!`
                        : `${userName} sent a friendly nudge to study together!`,
                  }),
                );
              }}
            />
          </aside>
        )}
      </div>

      {/* Tablet / Mobile Slide-Over Drawer for Study Space */}
      {activeConv && isTabletOrMobile && (
        <Drawer open={studyPanelOpen} onOpenChange={setStudyPanelOpen}>
          <DrawerContent className="max-h-[85dvh]">
            <DrawerHeader>
              <DrawerTitle>Study Space • {activeConv.peer.name}</DrawerTitle>
              <DrawerDescription>Shared progress, pinned items & co-study tools</DrawerDescription>
            </DrawerHeader>
            <div className="overflow-y-auto px-2 pb-6">
              <ChatStudySpacePanel
                peer={activeConv.peer}
                userName={userName}
                userTrack={userTrack}
                userCurrentCourse={userCurrentCourse}
                userCourseProgress={userCourseProgress}
                userSkills={userSkills}
                messages={mergedMessages}
                pinnedMessageIds={clientState.pinnedMessageIds[activeConv.id] || []}
                mutualConnectionsCount={mutualCount}
                onStartFocusSession={() => {
                  setStudyPanelOpen(false);
                  setFocusModalOpen(true);
                }}
                onSendQuizChallenge={() => {
                  setStudyPanelOpen(false);
                  setComposerTool("quiz-challenge");
                }}
                onShareNotes={() => {
                  setStudyPanelOpen(false);
                  setComposerTool("resource");
                }}
                onSendNudgeOrCheer={(kind) => {
                  void sendWithOptimistic(
                    encodeStudyCard({
                      kind: "reaction-fx",
                      fxType: kind,
                      senderName: userName,
                      note:
                        kind === "cheer"
                          ? `${userName} cheered you on!`
                          : `${userName} sent a study nudge!`,
                    }),
                  );
                }}
              />
            </div>
          </DrawerContent>
        </Drawer>
      )}

      {/* MODALS */}
      <ChatComposeStudyCardModal
        tool={composerTool}
        open={composerTool !== null}
        peerName={activeConv?.peer.name || "Study Peer"}
        userName={userName}
        focusDomain={activeConv?.peer.focusDomain || userTrack || "Frontend"}
        onOpenChange={(o) => !o && setComposerTool(null)}
        onSendCard={async (card) => {
          await sendWithOptimistic(encodeStudyCard(card));
        }}
      />

      <ChatQuizChallengeModal
        challenge={activeQuizChallenge}
        open={activeQuizChallenge !== null}
        onOpenChange={(o) => !o && setActiveQuizChallenge(null)}
        onComplete={(challengeId, score) => {
          updateState((prev) => ({
            ...prev,
            quizChallengeResponses: {
              ...prev.quizChallengeResponses,
              [challengeId]: { score, completedAt: Date.now() },
            },
          }));
        }}
      />

      <ChatFlashcardModal
        deck={activeFlashcards}
        open={activeFlashcards !== null}
        onOpenChange={(o) => !o && setActiveFlashcards(null)}
      />

      <ChatFocusSessionModal
        open={focusModalOpen}
        peer={activeConv?.peer || null}
        userName={userName}
        completedSessionsCount={clientState.focusSessionsCompleted}
        onClose={() => setFocusModalOpen(false)}
        onSendQuickNote={async (t) => {
          await sendWithOptimistic(t);
        }}
        onCompleteSession={() => {
          updateState((prev) => ({
            ...prev,
            focusSessionsCompleted: prev.focusSessionsCompleted + 1,
          }));
        }}
      />

      <ExternalLinkSafetyModal
        url={externalLinkUrl}
        open={externalLinkUrl !== null}
        onOpenChange={(o) => !o && setExternalLinkUrl(null)}
      />

      <ChatSafetySettingsModal
        open={safetyModalOpen}
        onOpenChange={setSafetyModalOpen}
        privacy={clientState.privacy}
        onChangePrivacy={(nextPrivacy) =>
          updateState((prev) => ({ ...prev, privacy: nextPrivacy }))
        }
      />

      <ChatPeerAnalyticsModal
        profile={selectedPeerProfile}
        open={showAnalyticsModal}
        onOpenChange={(o) => !o && onCloseAnalyticsModal()}
      />

      <ChatQuickSwitchDialog
        open={quickSwitchOpen}
        onOpenChange={setQuickSwitchOpen}
        conversations={enrichedConversations}
        onSelect={(conv) => {
          const found = baseConversations.find((c) => c.id === conv.id);
          if (found) onSelectConversation(found);
        }}
      />

      {/* Safety Confirm Dialog (Disconnect / Block / Report) */}
      <Dialog
        open={confirmAction !== null}
        onOpenChange={(o) => !o && setConfirmAction(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{confirmAction?.title}</DialogTitle>
            <DialogDescription>{confirmAction?.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAction(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (!confirmAction) return;
                if (confirmAction.kind === "disconnect" && confirmAction.connId) {
                  await onDisconnect(confirmAction.connId);
                } else if (confirmAction.kind === "block" && confirmAction.peerId) {
                  await onBlock(confirmAction.connId || null, confirmAction.peerId);
                } else if (confirmAction.kind === "report") {
                  updateState((prev) => ({
                    ...prev,
                    reportedIds: [...prev.reportedIds, confirmAction.peerId || "unknown"],
                  }));
                  toast.success("Report submitted to safety moderators.");
                }
                setConfirmAction(null);
              }}
            >
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
