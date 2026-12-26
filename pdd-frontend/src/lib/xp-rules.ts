/**
 * Shared XP, Penalty, Hydration Preservation & Date Parsing Rules
 * Used by both `store.ts` and unit tests so production logic is tested directly.
 */

export const GRACE_PERIOD_MS = 48 * 60 * 60 * 1000; // 48 hours
export const DAILY_PENALTY_RATE = 0.1; // 10% of assessment XP reward per day late
export const MAX_PENALTY_RATE = 0.5; // Capped at 50% of assessment XP reward

export interface UserProgressSnapshot {
  id?: string;
  name?: string;
  email?: string;
  registeredAt?: number;
  streak?: number;
  coursesCompleted?: number;
  careerFitScore?: number;
  xp?: number;
}

export interface NormalizedProgressSnapshot {
  id: string;
  name: string;
  email: string;
  registeredAt: number;
  streak: number;
  coursesCompleted: number;
  careerFitScore: number;
  xp: number;
}

export function clampXp(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || Number.isNaN(num)) return 0;
  return Math.max(0, Math.round(num));
}

export function parseDeadlineWithYear(
  deadline?: string | null,
  referenceDate: Date = new Date(),
): Date | null {
  if (!deadline || typeof deadline !== "string") return null;
  const trimmed = deadline.trim();
  if (!trimmed) return null;

  // 1. ISO timestamp or string already containing a 4-digit year parses directly
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed) || /\b(19|20)\d{2}\b/.test(trimmed)) {
    const cleanedYear = trimmed.replace("·", " ").replace(/\s+/g, " ").trim();
    const direct = new Date(cleanedYear);
    if (!Number.isNaN(direct.getTime())) {
      return direct;
    }
  }

  // 2. Parse human-readable strings like "Mon Oct 12 · 11:59 PM" using referenceDate's year
  try {
    const cleaned = trimmed.replace("·", "").replace(/\s+/g, " ").trim();
    const parts = cleaned.split(" ");
    const monthNames = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

    let monthIdx = -1;
    let dayNum = NaN;
    let timePart = "23:59";
    let ampmPart = "";

    for (let i = 0; i < parts.length; i++) {
      const m = parts[i].replace(/[^a-zA-Z]/g, "").toLowerCase().slice(0, 3);
      const foundMonth = monthNames.indexOf(m);
      if (foundMonth !== -1 && monthIdx === -1) {
        monthIdx = foundMonth;
        if (parts[i + 1]) {
          dayNum = parseInt(parts[i + 1].replace(/[^0-9]/g, ""), 10);
        }
      }
      if (/\d+:\d+/.test(parts[i])) {
        timePart = parts[i];
      }
      if (/^(am|pm)$/i.test(parts[i])) {
        ampmPart = parts[i];
      }
    }

    if (monthIdx !== -1 && !Number.isNaN(dayNum) && dayNum >= 1 && dayNum <= 31) {
      let hours = 23;
      let minutes = 59;
      const timeMatch = timePart.match(/(\d+):(\d+)/);
      if (timeMatch) {
        hours = parseInt(timeMatch[1], 10);
        minutes = parseInt(timeMatch[2], 10);
      }
      if (ampmPart.toLowerCase() === "pm" && hours < 12) hours += 12;
      else if (ampmPart.toLowerCase() === "am" && hours === 12) hours = 0;

      const baseYear = referenceDate.getFullYear();
      return new Date(baseYear, monthIdx, dayNum, hours, minutes, 0, 0);
    }
  } catch {
    // Fall through
  }

  return null;
}

export interface PenaltyComputationInput {
  baseReward: number;
  dueDate: Date;
  now: Date;
  lastPenalizedAt?: Date | null;
  alreadyPenalizedXp?: number;
  currentXp: number;
}

export interface PenaltyComputationResult {
  deductedXp: number;
  nextTotalXp: number;
  nextLastPenalizedAt: string | null;
  totalPenalizedForAssessment: number;
  withinGracePeriod: boolean;
}

/**
 * Computes idempotent overdue penalty with a 48h grace period,
 * 10% per day past grace, capped at 50% of the assessment's XP reward,
 * and clamped so user total XP never drops below 0.
 */
export function computeLatePenalty({
  baseReward,
  dueDate,
  now,
  lastPenalizedAt = null,
  alreadyPenalizedXp = 0,
  currentXp,
}: PenaltyComputationInput): PenaltyComputationResult {
  const safeCurrentXp = clampXp(currentXp);
  const safeReward = Math.max(0, Math.round(baseReward));
  const graceEndsAt = new Date(dueDate.getTime() + GRACE_PERIOD_MS);

  if (now.getTime() <= graceEndsAt.getTime() || safeReward === 0) {
    return {
      deductedXp: 0,
      nextTotalXp: safeCurrentXp,
      nextLastPenalizedAt: lastPenalizedAt ? lastPenalizedAt.toISOString() : null,
      totalPenalizedForAssessment: clampXp(alreadyPenalizedXp),
      withinGracePeriod: true,
    };
  }

  const maxCap = Math.round(safeReward * MAX_PENALTY_RATE);
  const dailyChunk = Math.round(safeReward * DAILY_PENALTY_RATE);

  // Strict 24h idempotency window: never apply another deduction within 24 hours of the last one
  if (lastPenalizedAt && now.getTime() - lastPenalizedAt.getTime() < 24 * 60 * 60 * 1000) {
    const priorEstimate = Math.max(
      clampXp(alreadyPenalizedXp),
      lastPenalizedAt.getTime() > graceEndsAt.getTime()
        ? Math.min(
            maxCap,
            Math.max(1, Math.ceil((lastPenalizedAt.getTime() - graceEndsAt.getTime()) / (24 * 60 * 60 * 1000))) *
              dailyChunk,
          )
        : 0,
    );
    return {
      deductedXp: 0,
      nextTotalXp: safeCurrentXp,
      nextLastPenalizedAt: lastPenalizedAt.toISOString(),
      totalPenalizedForAssessment: priorEstimate,
      withinGracePeriod: false,
    };
  }

  const msPastGrace = now.getTime() - graceEndsAt.getTime();
  const totalBillableDays = Math.max(1, Math.ceil(msPastGrace / (24 * 60 * 60 * 1000)));
  const targetTotalPenalty = Math.min(maxCap, totalBillableDays * dailyChunk);

  const effectiveBaseline =
    lastPenalizedAt && lastPenalizedAt.getTime() > graceEndsAt.getTime()
      ? Math.max(
          1,
          Math.ceil((lastPenalizedAt.getTime() - graceEndsAt.getTime()) / (24 * 60 * 60 * 1000)),
        )
      : 0;
  const alreadyDeductedEstimate = Math.max(
    clampXp(alreadyPenalizedXp),
    Math.min(maxCap, effectiveBaseline * dailyChunk),
  );

  const rawDelta = Math.max(0, targetTotalPenalty - alreadyDeductedEstimate);
  const actualDeduction = Math.min(rawDelta, safeCurrentXp);

  return {
    deductedXp: actualDeduction,
    nextTotalXp: clampXp(safeCurrentXp - actualDeduction),
    nextLastPenalizedAt: actualDeduction > 0 ? now.toISOString() : lastPenalizedAt?.toISOString() || null,
    totalPenalizedForAssessment: alreadyDeductedEstimate + actualDeduction,
    withinGracePeriod: false,
  };
}

/**
 * Preserves known progress metrics during auth/session updates so transient
 * setAuth or onAuthStateChange events never overwrite XP, streak, or Career Fit with zeros.
 */
export function preserveProgressOnAuthTransition(
  prevUser: UserProgressSnapshot | null,
  incoming: { id: string; name: string; email: string; registeredAt?: number },
  fallbackNums?: Partial<{
    streak: number;
    coursesCompleted: number;
    careerFitScore: number;
    xp: number;
    registeredAt: number;
  }>,
  cachedProfile?: Record<string, any> | null,
): NormalizedProgressSnapshot {
  const sameUser = Boolean(prevUser?.id && prevUser.id === incoming.id);

  const cachedXp = cachedProfile?.xp;
  const cachedStreak = cachedProfile?.streak;
  const cachedCourses = cachedProfile?.courses_completed ?? cachedProfile?.coursesCompleted;
  const cachedFit = cachedProfile?.career_fit_score ?? cachedProfile?.careerFitScore;

  const prevStreak = prevUser?.streak ?? 0;
  const prevCourses = prevUser?.coursesCompleted ?? 0;
  const prevFit = prevUser?.careerFitScore ?? 0;
  const prevXp = prevUser?.xp ?? 0;

  return {
    id: incoming.id,
    name: incoming.name,
    email: incoming.email,
    registeredAt:
      incoming.registeredAt ??
      (sameUser ? prevUser?.registeredAt : undefined) ??
      fallbackNums?.registeredAt ??
      Date.now(),
    streak:
      sameUser && prevStreak > 0
        ? prevStreak
        : (fallbackNums?.streak ?? cachedStreak ?? (sameUser ? prevStreak : 0)),
    coursesCompleted:
      sameUser && prevCourses > 0
        ? prevCourses
        : (fallbackNums?.coursesCompleted ??
          cachedCourses ??
          (sameUser ? prevCourses : 0)),
    careerFitScore:
      sameUser && prevFit > 0
        ? prevFit
        : (fallbackNums?.careerFitScore ??
          cachedFit ??
          (sameUser ? prevFit : 0)),
    xp: clampXp(
      sameUser && prevXp > 0
        ? prevXp
        : (fallbackNums?.xp ?? cachedXp ?? (sameUser ? prevXp : 0)),
    ),
  };
}

export const DOMAIN_SKILL_WEIGHTS: Record<string, Record<string, number>> = {
  Frontend: {
    React: 1.5,
    TypeScript: 1.3,
    "UI Architecture": 1.2,
    CSS: 1.1,
    JavaScript: 1.3,
    Frontend: 1.2,
  },
  Backend: {
    "Node.js": 1.4,
    SQL: 1.4,
    "REST APIs": 1.3,
    Docker: 1.1,
    Backend: 1.2,
  },
  Mobile: {
    "React Native": 1.5,
    Navigation: 1.2,
    Expo: 1.2,
    Mobile: 1.2,
  },
  AI: {
    Python: 1.4,
    PyTorch: 1.4,
    "Model Eval": 1.3,
    AI: 1.2,
  },
};

export interface XpTransaction {
  id: string;
  user_id: string;
  delta: number;
  reason: string;
  ref_id: string;
  created_at: string;
}

export interface CareerFitDetails {
  score: number | null;
  hasEnoughData: boolean;
  topSkills: Array<{ skill: string; bestPct: number; weight: number }>;
}

/**
 * Computes score-scaled XP for completing an assessment.
 * Rewards proportionally to score percentage with a 10% minimum participation floor.
 */
export function computeScaledAssessmentXp(
  baseReward: number = 800,
  scorePct?: number | null,
): number {
  const safeBase = Math.max(0, Math.round(baseReward));
  if (safeBase === 0) return 0;
  if (typeof scorePct !== "number" || Number.isNaN(scorePct)) {
    return safeBase;
  }
  const clampedPct = Math.max(10, Math.min(100, scorePct));
  return Math.round((safeBase * clampedPct) / 100);
}

/**
 * Computes Career Fit Score from verified graded assessment scores across skills,
 * weighted by the target domain's required skills.
 * Returns `hasEnoughData: false` and `score: null` when no graded assessments exist.
 */
export function computeCareerFitScore(params: {
  gradedAssessments: Array<{
    subject?: string;
    skills?: string[];
    scorePct: number | null;
  }>;
  targetDomain?: string | null;
}): CareerFitDetails {
  const { gradedAssessments, targetDomain } = params;
  const valid = gradedAssessments.filter(
    (a) => typeof a.scorePct === "number" && Number.isFinite(a.scorePct),
  );
  if (valid.length === 0) {
    return { score: null, hasEnoughData: false, topSkills: [] };
  }

  const weightsMap = DOMAIN_SKILL_WEIGHTS[targetDomain || "Mobile"] || {};
  const bestBySkill: Record<string, number> = {};

  for (const item of valid) {
    const pct = Math.max(0, Math.min(100, Math.round(item.scorePct!)));
    const skillTags =
      Array.isArray(item.skills) && item.skills.length > 0
        ? item.skills
        : item.subject
          ? [item.subject]
          : ["General"];

    for (const rawSkill of skillTags) {
      const skill = rawSkill.trim();
      if (!skill) continue;
      bestBySkill[skill] = Math.max(bestBySkill[skill] ?? 0, pct);
    }
  }

  const entries = Object.entries(bestBySkill).map(([skill, bestPct]) => {
    const exactWeight = weightsMap[skill];
    const partialWeight =
      exactWeight ??
      Object.entries(weightsMap).find(([k]) =>
        skill.toLowerCase().includes(k.toLowerCase()),
      )?.[1] ??
      1.0;
    return { skill, bestPct, weight: partialWeight };
  });

  if (entries.length === 0) {
    return { score: null, hasEnoughData: false, topSkills: [] };
  }

  const weightedSum = entries.reduce((sum, e) => sum + e.bestPct * e.weight, 0);
  const weightTotal = entries.reduce((sum, e) => sum + e.weight, 0);
  const computed = weightTotal > 0 ? Math.round(weightedSum / weightTotal) : 0;

  return {
    score: Math.max(0, Math.min(100, computed)),
    hasEnoughData: true,
    topSkills: [...entries].sort((a, b) => b.bestPct * b.weight - a.bestPct * a.weight).slice(0, 3),
  };
}

/**
 * Generates relative assessment due dates (days 7, 14, 21) from anchor enrollment date
 * so newly enrolled learners never start overdue.
 */
export function buildRelativeDueDateIso(
  anchorDateInput?: string | number | Date | null,
  sequenceIndex: number = 1,
): string {
  const anchor = anchorDateInput ? new Date(anchorDateInput) : new Date();
  const safeAnchor = Number.isNaN(anchor.getTime()) ? new Date() : anchor;
  const daysOut = Math.min(3, Math.max(1, sequenceIndex)) * 7;
  return new Date(safeAnchor.getTime() + daysOut * 24 * 60 * 60 * 1000).toISOString();
}

/**
 * Recomputes expected user XP from historical submissions and course completions
 * for the Phase 1 dry-run recovery script.
 */
export function recomputeUserXpFromRecords(input: {
  storedXp: number;
  signupBonusXp?: number;
  submissions: Array<{ baseReward?: number; scorePct?: number | null }>;
  coursesCompletedCount: number;
  penaltiesDeducted?: number;
}): { storedXp: number; expectedXp: number; difference: number } {
  const signup = input.signupBonusXp ?? 100;
  const subXp = input.submissions.reduce(
    (sum, s) => sum + computeScaledAssessmentXp(s.baseReward ?? 800, s.scorePct),
    0,
  );
  const courseXp = Math.max(0, input.coursesCompletedCount) * 100;
  const penalties = Math.max(0, input.penaltiesDeducted ?? 0);
  const expectedXp = clampXp(signup + subXp + courseXp - penalties);
  const stored = clampXp(input.storedXp);
  return {
    storedXp: stored,
    expectedXp,
    difference: expectedXp - stored,
  };
}

export function normalizeCourseLedgerRef(courseTitle: string): string {
  const slug = courseTitle
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `course:${slug || "unknown"}`;
}

/**
 * Course completion XP is awarded once per course (returns 0 if already completed).
 */
export function computeCourseCompletionDelta(
  alreadyCompleted: boolean,
  courseTitle: string,
  xpAmount: number = 100,
): { deltaXp: number; refId: string } {
  const refId = normalizeCourseLedgerRef(courseTitle);
  if (alreadyCompleted) {
    return { deltaXp: 0, refId };
  }
  return { deltaXp: Math.max(0, Math.round(xpAmount)), refId };
}

/**
 * Assessment XP is earned once per assessment; retakes award ONLY the positive delta
 * when the new score produces higher scaled XP than the previous best attempt.
 */
export function computeAssessmentRetakeXpDelta(input: {
  assessmentId: string;
  baseReward?: number;
  newScorePct?: number | null;
  existingBestScorePct?: number | null;
  existingBestXpAwarded?: number | null;
  alreadyAwardedBaseRef?: boolean;
}): { deltaXp: number; newTotalForAssessment: number; refId: string } {
  const baseReward = input.baseReward ?? 800;
  const candidateXp = computeScaledAssessmentXp(baseReward, input.newScorePct);

  const prevFromXp =
    typeof input.existingBestXpAwarded === "number" && Number.isFinite(input.existingBestXpAwarded)
      ? Math.max(0, Math.round(input.existingBestXpAwarded))
      : 0;
  const prevFromPct =
    typeof input.existingBestScorePct === "number" && Number.isFinite(input.existingBestScorePct)
      ? computeScaledAssessmentXp(baseReward, input.existingBestScorePct)
      : 0;

  const prevBestXp = Math.max(prevFromXp, prevFromPct);

  if (prevBestXp === 0 && !input.alreadyAwardedBaseRef) {
    return {
      deltaXp: candidateXp,
      newTotalForAssessment: candidateXp,
      refId: `assessment:${input.assessmentId}`,
    };
  }

  const deltaXp = Math.max(0, candidateXp - prevBestXp);
  const effectivePrev = Math.max(prevBestXp, deltaXp === 0 ? candidateXp : prevBestXp);

  return {
    deltaXp,
    newTotalForAssessment: Math.max(effectivePrev, candidateXp),
    refId: `assessment:${input.assessmentId}:delta:${effectivePrev}:${candidateXp}`,
  };
}

