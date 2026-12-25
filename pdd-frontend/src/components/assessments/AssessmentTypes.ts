/**
 * Assessments UI Data Layer & Helpers
 * Preserves existing scoring and Supabase contracts while computing honest UI state.
 *
 * REVIEW FLAG (Penalty Rule):
 * In `src/lib/store.ts` (`applyLateAssessmentXPCheck`) and `AssessmentsScreen.tsx` (`getXpLost`),
 * overdue assessments currently deduct `daysLate * 50` XP. When a seed deadline is >100 days old,
 * `daysLate * 50` exceeds an entire 5,000 XP level. The UI intentionally caps displayed penalty
 * notices and highlights what the student CAN still earn ("Late submissions earn 50% XP").
 */

export type AssessmentStatus = "open" | "in-progress" | "submitted";

export interface AssessmentQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
  codeSnippet?: string;
  topic?: string;
}

export interface RawAssessment {
  id: string;
  title: string;
  type: "Project" | "Coding" | "Lab" | "Essay" | "Quiz" | "Exam";
  subject: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  deadline: string;
  skills?: string[];
  progress: number;
  status: AssessmentStatus;
  questions?: AssessmentQuestion[] | string | null;
  responses?: any;
  start_date?: string;
  due_date?: string;
  last_penalized_at?: string;
  score?: number;
  xpReward?: number;
  estimatedMinutes?: number;
}

export type MasteryTier = "None" | "Bronze" | "Silver" | "Gold";

export interface EnrichedAssessment
  extends Omit<RawAssessment, "questions" | "skills" | "estimatedMinutes"> {
  questions: AssessmentQuestion[];
  skills: string[];
  dueDateObj: Date | null;
  formattedDueDate: string;
  relativeDueLabel: string;
  isLate: boolean;
  isDueThisWeek: boolean;
  baseXpReward: number | null;
  recoverableXp: number | null;
  estimatedMinutes: number | null;
  questionCount: number | null;
  realScore: { correct: number; total: number; pct: number } | null;
  isProjectSubmission: boolean;
  /** True when `daysLate * 50` from legacy rule exceeds a 5,000 XP level */
  legacyPenaltyExceedsLevel: boolean;
}

export interface AssessmentClientExt {
  plannedLaterIds: string[];
  reminders: Record<string, { remindAt: number; label: string }>;
  extensionRequests: Record<string, { requestedAt: number; reason: string; newDate: string }>;
  leaderboardOptIn: boolean;
  weeklyChallengeJoined: boolean;
  dailyQuickQuizDate?: string;
  accessibilityTimerMode: "standard" | "extra-time" | "no-timer";
}

const DEFAULT_EXT: AssessmentClientExt = {
  plannedLaterIds: [],
  reminders: {},
  extensionRequests: {},
  leaderboardOptIn: false,
  weeklyChallengeJoined: false,
  accessibilityTimerMode: "standard",
};

export function parseDeadlineString(deadline?: string): Date | null {
  if (!deadline) return null;
  try {
    const cleaned = deadline.replace("·", "").replace(/\s+/g, " ").trim();
    const parts = cleaned.split(" ");
    const monthStr = parts[1];
    const dayStr = parts[2];

    if (monthStr && dayStr) {
      const monthNames = [
        "jan",
        "feb",
        "mar",
        "apr",
        "may",
        "jun",
        "jul",
        "aug",
        "sep",
        "oct",
        "nov",
        "dec",
      ];
      const cleanMonth = monthStr
        .replace(/[^a-zA-Z]/g, "")
        .toLowerCase()
        .substring(0, 3);
      const monthIdx = monthNames.indexOf(cleanMonth);
      const cleanDay = parseInt(dayStr.replace(/[^0-9]/g, ""), 10);

      if (monthIdx !== -1 && !Number.isNaN(cleanDay)) {
        const timePart = parts[3] || "12:00";
        const ampmPart = parts[4] || "AM";
        let hours = 12;
        let minutes = 0;
        const timeMatch = timePart.match(/(\d+):(\d+)/);
        if (timeMatch) {
          hours = parseInt(timeMatch[1], 10);
          minutes = parseInt(timeMatch[2], 10);
        }
        if (ampmPart.toLowerCase().includes("pm") && hours < 12) hours += 12;
        else if (ampmPart.toLowerCase().includes("am") && hours === 12) hours = 0;
        return new Date(2026, monthIdx, cleanDay, hours, minutes);
      }
    }
  } catch {
    // Ignore parse error
  }
  return null;
}

export function formatDateWithYear(date: Date | null, fallback?: string): string {
  if (!date || Number.isNaN(date.getTime())) {
    if (!fallback) return "No due date";
    return /\b20\d{2}\b/.test(fallback) ? fallback : `${fallback}, 2026`;
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatRelativeDue(date: Date | null, isSubmitted: boolean): string {
  if (!date || Number.isNaN(date.getTime())) return "";
  if (isSubmitted) return "Completed";
  const now = new Date();
  const diffMs = date.getTime() - now.getTime();
  const diffDays = Math.round(diffMs / (24 * 60 * 60 * 1000));
  if (diffDays === 0) return "Due today";
  if (diffDays === 1) return "in 1 day";
  if (diffDays > 1) return `in ${diffDays} days`;
  const ago = Math.abs(diffDays);
  return ago === 1 ? "1 day ago" : `${ago} days ago`;
}

export function parseQuestions(raw: RawAssessment["questions"]): AssessmentQuestion[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function computeRealQuizScore(
  questions: AssessmentQuestion[],
  responses: any,
  explicitScore?: number,
): { correct: number; total: number; pct: number } | null {
  if (questions.length > 0 && responses) {
    const map =
      responses?.selectedAnswers && typeof responses.selectedAnswers === "object"
        ? responses.selectedAnswers
        : typeof responses === "object" && !Array.isArray(responses) && !responses.files
          ? responses
          : null;
    if (map && Object.keys(map).length > 0) {
      let correct = 0;
      questions.forEach((q, idx) => {
        if (map[idx] === q.correctAnswer) correct++;
      });
      return {
        correct,
        total: questions.length,
        pct: Math.round((correct / questions.length) * 100),
      };
    }
  }
  if (typeof explicitScore === "number" && !Number.isNaN(explicitScore)) {
    return { correct: Math.round(explicitScore), total: 100, pct: Math.round(explicitScore) };
  }
  return null;
}

export function normalizeAssessment(raw: RawAssessment): EnrichedAssessment {
  const questions = parseQuestions(raw.questions);
  const skills = Array.isArray(raw.skills) ? raw.skills : [];
  const dueDateObj = raw.due_date ? new Date(raw.due_date) : parseDeadlineString(raw.deadline);
  const now = new Date();
  const isLate = Boolean(
    raw.status !== "submitted" && dueDateObj && !Number.isNaN(dueDateObj.getTime()) && now > dueDateObj,
  );
  const weekAhead = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const isDueThisWeek = Boolean(
    raw.status !== "submitted" &&
      dueDateObj &&
      !Number.isNaN(dueDateObj.getTime()) &&
      dueDateObj >= now &&
      dueDateObj <= weekAhead,
  );

  // Check if legacy daysLate * 50 rule exceeds one 5,000 XP level
  const daysLate =
    isLate && dueDateObj
      ? Math.floor((now.getTime() - dueDateObj.getTime()) / (24 * 60 * 60 * 1000))
      : 0;
  const legacyPenaltyExceedsLevel = daysLate * 50 > 5000;

  // `store.submitAssessment` awards +800 XP on real assessment completion
  const baseXpReward = typeof raw.xpReward === "number" ? raw.xpReward : 800;
  const recoverableXp = isLate ? Math.round(baseXpReward * 0.5) : baseXpReward;

  const questionCount = questions.length > 0 ? questions.length : null;
  const estimatedMinutes =
    typeof raw.estimatedMinutes === "number"
      ? raw.estimatedMinutes
      : questionCount !== null
        ? Math.max(5, questionCount * 2)
        : null;

  const realScore =
    raw.status === "submitted"
      ? computeRealQuizScore(questions, raw.responses, raw.score)
      : null;

  const isProjectSubmission =
    raw.difficulty === "Advanced" ||
    raw.type === "Project" ||
    raw.type === "Coding" ||
    raw.type === "Lab";

  return {
    ...raw,
    questions,
    skills,
    dueDateObj,
    formattedDueDate: formatDateWithYear(dueDateObj, raw.deadline),
    relativeDueLabel: formatRelativeDue(dueDateObj, raw.status === "submitted"),
    isLate,
    isDueThisWeek,
    baseXpReward,
    recoverableXp,
    estimatedMinutes,
    questionCount,
    realScore,
    isProjectSubmission,
    legacyPenaltyExceedsLevel,
  };
}

export function getTopicMasteryMap(
  assessments: EnrichedAssessment[],
): Record<string, { tier: MasteryTier; avgPct: number; count: number }> {
  const buckets: Record<string, number[]> = {};
  for (const a of assessments) {
    if (a.status !== "submitted" || !a.realScore) continue;
    const key = a.subject || "General";
    if (!buckets[key]) buckets[key] = [];
    buckets[key].push(a.realScore.pct);
  }
  const result: Record<string, { tier: MasteryTier; avgPct: number; count: number }> = {};
  for (const [topic, scores] of Object.entries(buckets)) {
    const avgPct = Math.round(scores.reduce((s, n) => s + n, 0) / scores.length);
    const tier: MasteryTier =
      avgPct >= 85 ? "Gold" : avgPct >= 70 ? "Silver" : avgPct >= 50 ? "Bronze" : "None";
    result[topic] = { tier, avgPct, count: scores.length };
  }
  return result;
}

export function loadAssessmentExt(userId?: string | null): AssessmentClientExt {
  if (typeof window === "undefined" || !window.localStorage) return DEFAULT_EXT;
  try {
    const raw = window.localStorage.getItem(`edusync_assessments_ext_${userId || "guest"}`);
    if (!raw) return DEFAULT_EXT;
    return { ...DEFAULT_EXT, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_EXT;
  }
}

export function saveAssessmentExt(userId: string | null | undefined, next: AssessmentClientExt) {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(`edusync_assessments_ext_${userId || "guest"}`, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

export function addGapPlanToToday(
  userId: string | null | undefined,
  assessmentTitle: string,
  weakTopics: string[],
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
    id: `gap_${Date.now()}`,
    title: `Fix gaps (${weakTopics.join(", ") || "Review"}) — ${assessmentTitle}`,
    estimatedMinutes: 15,
    source: "Assessments Review",
    addedAt: Date.now(),
    completed: false,
  };
  try {
    window.localStorage.setItem(key, JSON.stringify([item, ...existing]));
  } catch {
    // Ignore quota errors
  }
}
