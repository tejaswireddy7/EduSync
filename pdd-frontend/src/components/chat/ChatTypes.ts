/**
 * Messenger ("Study Together") Types, Rich Card Codec & Client Persistence Layer
 *
 * Preserves existing Supabase schemas (`peer_connections`, `peer_conversations`,
 * `peer_conversation_participants`, `peer_messages`) while encoding rich Study Cards
 * cleanly inside `peer_messages.message` with a prefixed JSON envelope.
 *
 * API / BACKEND SUPPORT NEEDED LATER:
 * - Native columns or tables for rich study cards, reactions, pinned messages, edits/deletes
 * - Real-time WebSocket / Supabase Presence channel for online/studying/typing indicators
 * - Shared focus-timer session sync room & joint XP ledger
 * - Connection-request decline reasons & safety block/report audit endpoints
 */

export interface PeerUser {
  id: string;
  name: string;
  email: string;
  focusDomain: string;
  proficiency: string;
  currentCourse: string | null;
  currentCourseProgress: number | null;
  skills: string[];
  streak: number | null;
  xp: number | null;
  coursesCompleted: number | null;
  careerFitScore: number | null;
  initials: string;
  colors: string[];
  /** Only populated when backend/realtime presence confirms status; null hides fake dots */
  presence: "online" | "studying" | "away" | null;
}

export interface ChatConnection {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: "pending" | "accepted" | "rejected" | "blocked";
}

export interface RawChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  message: string;
  created_at: string;
  is_read: boolean;
  attachment_url?: string | null;
  attachment_name?: string | null;
  deliveryState?: "sending" | "sent" | "failed";
}

export interface ChatConversation {
  id: string;
  peer: PeerUser;
  lastMessage?: RawChatMessage | null;
}

export type StudyCardPayload =
  | {
      kind: "resource";
      title: string;
      source: string;
      resourceType: string;
      url: string;
    }
  | {
      kind: "quiz-challenge";
      challengeId: string;
      title: string;
      subject: string;
      challengerName: string;
      challengerScore?: number;
      questions: Array<{
        question: string;
        options: string[];
        correctAnswer: number;
      }>;
    }
  | {
      kind: "flashcards";
      title: string;
      topic: string;
      cards: Array<{ front: string; back: string }>;
    }
  | {
      kind: "code";
      language: string;
      filename?: string;
      code: string;
      note?: string;
    }
  | {
      kind: "session-invite";
      inviteId: string;
      topic: string;
      dateTime: string;
      durationMinutes: number;
    }
  | {
      kind: "milestone";
      headline: string;
      course: string;
      badgeLabel: string;
    }
  | {
      kind: "reaction-fx";
      fxType: "nudge" | "cheer";
      senderName: string;
      note: string;
    }
  | {
      kind: "reply";
      replyToId: string;
      replyAuthor: string;
      replyPreview: string;
      body: string;
    };

export const STUDY_CARD_PREFIX = "__EDUSYNC_CARD__:";

export function encodeStudyCard(payload: StudyCardPayload): string {
  return `${STUDY_CARD_PREFIX}${JSON.stringify(payload)}`;
}

export function decodeStudyCard(message: string): StudyCardPayload | null {
  if (!message || !message.startsWith(STUDY_CARD_PREFIX)) return null;
  try {
    const parsed = JSON.parse(message.slice(STUDY_CARD_PREFIX.length));
    if (parsed && typeof parsed === "object" && typeof parsed.kind === "string") {
      return parsed as StudyCardPayload;
    }
  } catch {
    // Fallback to plain text if malformed
  }
  return null;
}

export function getReadableMessagePreview(message?: string | null): string {
  if (!message) return "No messages yet";
  const card = decodeStudyCard(message);
  if (!card) return message;
  switch (card.kind) {
    case "resource":
      return `Shared resource: ${card.title}`;
    case "quiz-challenge":
      return `Quiz challenge: ${card.title}`;
    case "flashcards":
      return `Flashcard deck: ${card.title}`;
    case "code":
      return `Code snippet (${card.language})${card.filename ? `: ${card.filename}` : ""}`;
    case "session-invite":
      return `Study session invite: ${card.topic}`;
    case "milestone":
      return `Milestone: ${card.headline}`;
    case "reaction-fx":
      return card.fxType === "cheer" ? `Cheered you on!` : `Sent a study nudge!`;
    case "reply":
      return card.body;
    default:
      return "Study activity";
  }
}

export interface ChatPrivacySettings {
  whoCanMessage: "everyone" | "connections" | "same-track";
  privateNotifications: boolean;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface ChatClientState {
  pinnedConvIds: string[];
  mutedConvIds: string[];
  archivedConvIds: string[];
  pinnedMessageIds: Record<string, string[]>;
  reactions: Record<string, Record<string, string[]>>; // msgId -> emoji -> userIds
  editedMessages: Record<string, string>;
  deletedMessageIds: string[];
  savedResourceUrls: string[];
  savedNotes: Array<{ id: string; text: string; author: string; savedAt: number }>;
  quizChallengeResponses: Record<string, { score: number; completedAt: number }>;
  sessionInviteResponses: Record<string, "accepted" | "maybe" | "declined">;
  highFivedMessageIds: string[];
  drafts: Record<string, string>;
  focusSessionsCompleted: number;
  skippedDiscoverPeerIds: string[];
  reportedIds: string[];
  privacy: ChatPrivacySettings;
}

const DEFAULT_CHAT_STATE: ChatClientState = {
  pinnedConvIds: [],
  mutedConvIds: [],
  archivedConvIds: [],
  pinnedMessageIds: {},
  reactions: {},
  editedMessages: {},
  deletedMessageIds: [],
  savedResourceUrls: [],
  savedNotes: [],
  quizChallengeResponses: {},
  sessionInviteResponses: {},
  highFivedMessageIds: [],
  drafts: {},
  focusSessionsCompleted: 0,
  skippedDiscoverPeerIds: [],
  reportedIds: [],
  privacy: {
    whoCanMessage: "connections",
    privateNotifications: false,
    soundEnabled: false,
    hapticsEnabled: false,
  },
};

export function loadChatClientState(userId?: string | null): ChatClientState {
  if (typeof window === "undefined" || !window.localStorage) return DEFAULT_CHAT_STATE;
  try {
    const raw = window.localStorage.getItem(`edusync_chat_state_${userId || "guest"}`);
    if (!raw) return DEFAULT_CHAT_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CHAT_STATE,
      ...parsed,
      privacy: { ...DEFAULT_CHAT_STATE.privacy, ...(parsed?.privacy || {}) },
    };
  } catch {
    return DEFAULT_CHAT_STATE;
  }
}

export function saveChatClientState(userId: string | null | undefined, next: ChatClientState) {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(`edusync_chat_state_${userId || "guest"}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Compute an honest study buddy match percentage ONLY from real overlapping attributes
 * (shared track/domain, proficiency proximity, or shared skills).
 * Returns null if insufficient real data exists to avoid inventing fake scores.
 */
export function computeRealStudyBuddyMatch(
  userTrack?: string | null,
  userLevel?: string | null,
  userSkills: string[] = [],
  peer?: PeerUser,
): { pct: number; sharedSkills: string[]; sameTrack: boolean } | null {
  if (!peer || (!userTrack && userSkills.length === 0)) return null;
  const sameTrack = Boolean(
    userTrack && peer.focusDomain && userTrack.toLowerCase() === peer.focusDomain.toLowerCase(),
  );
  const peerSkillsLower = peer.skills.map((s) => s.toLowerCase());
  const sharedSkills = userSkills.filter((s) => peerSkillsLower.includes(s.toLowerCase()));

  let score = 0;
  let factors = 0;

  if (userTrack && peer.focusDomain) {
    factors++;
    score += sameTrack ? 55 : 20;
  }
  if (userLevel && peer.proficiency) {
    factors++;
    score += userLevel.toLowerCase() === peer.proficiency.toLowerCase() ? 30 : 15;
  }
  if (userSkills.length > 0 && peer.skills.length > 0) {
    factors++;
    score += Math.min(15, sharedSkills.length * 5);
  }

  if (factors === 0) return null;
  return {
    pct: Math.min(99, Math.max(25, score)),
    sharedSkills,
    sameTrack,
  };
}

export function addSessionInviteToToday(
  userId: string | null | undefined,
  topic: string,
  durationMinutes: number,
  peerName: string,
) {
  if (typeof window === "undefined" || !window.localStorage) return;
  const key = `edusync_today_plan_${userId || "guest"}`;
  let existing: any[] = [];
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) existing = JSON.parse(raw);
  } catch {
    existing = [];
  }
  const item = {
    id: `study_session_${Date.now()}`,
    title: `Study together with ${peerName}: ${topic}`,
    estimatedMinutes: durationMinutes,
    source: "Messenger Study Session",
    addedAt: Date.now(),
    completed: false,
  };
  try {
    window.localStorage.setItem(key, JSON.stringify([item, ...existing]));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatRelativeChatTime(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDayDivider(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Messages";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function playChatTone(kind: "send" | "receive") {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(kind === "send" ? 580 : 440, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(kind === "send" ? 720 : 520, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.03, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
  } catch {
    // Ignore blocked audio contexts
  }
}
