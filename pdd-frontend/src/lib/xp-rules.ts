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
