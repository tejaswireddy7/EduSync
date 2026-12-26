/**
 * Pure Client Storage Helpers for Onboarding Draft Autosave, Plan Persistence,
 * Remind-Me-Later Snooze, Catalog Gap Logging, Analytics, and Privacy Deletion.
 */
import { DEFAULT_ONBOARDING_ANSWERS } from "./onboarding-engine.ts";
import type {
  GeneratedLearningPlan,
  OnboardingAnswers,
  ScheduledStudySession,
} from "./onboarding-engine.ts";

const draftKey = (uid?: string) => `edusync_onboarding_draft_${uid || "guest"}`;
const planKey = (uid?: string) => `edusync_learning_plan_${uid || "guest"}`;
const remindKey = (uid?: string) => `edusync_onboarding_remind_later_${uid || "guest"}`;
const analyticsKey = (uid?: string) => `edusync_onboarding_events_${uid || "guest"}`;
const todayQueueKey = (uid?: string) => `edusync_today_plan_sessions_${uid || "guest"}`;
const CATALOG_GAPS_KEY = "edusync_catalog_gaps";

export function saveOnboardingDraft(uid: string | undefined, draft: OnboardingAnswers): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(draftKey(uid), JSON.stringify(draft));
  } catch {}
}

export function loadOnboardingDraft(uid: string | undefined): OnboardingAnswers {
  if (typeof window === "undefined" || !window.localStorage) {
    return DEFAULT_ONBOARDING_ANSWERS;
  }
  try {
    const raw = window.localStorage.getItem(draftKey(uid));
    if (!raw) return DEFAULT_ONBOARDING_ANSWERS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_ONBOARDING_ANSWERS,
      ...parsed,
      skillLevels: parsed.skillLevels || {},
      interests: Array.isArray(parsed.interests) ? parsed.interests : [],
      learningStyles: Array.isArray(parsed.learningStyles)
        ? parsed.learningStyles
        : DEFAULT_ONBOARDING_ANSWERS.learningStyles,
      blockers: Array.isArray(parsed.blockers) ? parsed.blockers : [],
      builtBefore: Array.isArray(parsed.builtBefore) ? parsed.builtBefore : [],
      preferredDays: Array.isArray(parsed.preferredDays)
        ? parsed.preferredDays
        : DEFAULT_ONBOARDING_ANSWERS.preferredDays,
      preferredTimes: Array.isArray(parsed.preferredTimes)
        ? parsed.preferredTimes
        : DEFAULT_ONBOARDING_ANSWERS.preferredTimes,
    };
  } catch {
    return DEFAULT_ONBOARDING_ANSWERS;
  }
}

export function clearOnboardingDraft(uid: string | undefined): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(draftKey(uid));
  } catch {}
}

export function saveLearningPlanLocal(
  uid: string | undefined,
  plan: GeneratedLearningPlan,
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(planKey(uid), JSON.stringify(plan));
    if (plan.status === "active") {
      window.localStorage.setItem(todayQueueKey(uid), JSON.stringify(plan.weeklySchedule.slice(0, 7)));
    }
  } catch {}
}

export function loadLearningPlanLocal(
  uid: string | undefined,
): GeneratedLearningPlan | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(planKey(uid));
    if (!raw) return null;
    return JSON.parse(raw) as GeneratedLearningPlan;
  } catch {
    return null;
  }
}

export function updateTodaySessionStatusLocal(
  uid: string | undefined,
  sessionId: string,
  completed: boolean,
): ScheduledStudySession[] {
  const plan = loadLearningPlanLocal(uid);
  if (!plan) return [];
  const nextSchedule = plan.weeklySchedule.map((s) =>
    s.id === sessionId ? { ...s, completed } : s,
  );
  saveLearningPlanLocal(uid, { ...plan, weeklySchedule: nextSchedule });
  return nextSchedule;
}

export function setOnboardingRemindLater(uid: string | undefined, value: boolean): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    if (value) {
      window.localStorage.setItem(remindKey(uid), String(Date.now()));
    } else {
      window.localStorage.removeItem(remindKey(uid));
    }
  } catch {}
}

export function isOnboardingRemindLaterSet(uid: string | undefined): boolean {
  if (typeof window === "undefined" || !window.localStorage) return false;
  try {
    return Boolean(window.localStorage.getItem(remindKey(uid)));
  } catch {
    return false;
  }
}

export function recordCatalogGapLocal(role: string): void {
  if (typeof window === "undefined" || !window.localStorage || !role) return;
  try {
    const raw = window.localStorage.getItem(CATALOG_GAPS_KEY);
    const list: Array<{ role: string; count: number; lastSeenIso: string }> = raw
      ? JSON.parse(raw)
      : [];
    const existing = list.find((item) => item.role === role);
    if (existing) {
      existing.count += 1;
      existing.lastSeenIso = new Date().toISOString();
    } else {
      list.push({ role, count: 1, lastSeenIso: new Date().toISOString() });
    }
    window.localStorage.setItem(CATALOG_GAPS_KEY, JSON.stringify(list));
  } catch {}
}

export interface OnboardingAnalyticsEvent {
  type: "step_completed" | "step_skipped" | "drop_off_save_exit" | "plan_created";
  stepIndex: number;
  stepId: string;
  timestampIso: string;
}

export function trackOnboardingEvent(
  uid: string | undefined,
  event: Omit<OnboardingAnalyticsEvent, "timestampIso">,
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(analyticsKey(uid));
    const list: OnboardingAnalyticsEvent[] = raw ? JSON.parse(raw) : [];
    list.push({ ...event, timestampIso: new Date().toISOString() });
    window.localStorage.setItem(analyticsKey(uid), JSON.stringify(list.slice(-80)));
  } catch {}
}

export function deleteAllOnboardingDataLocal(
  uid: string | undefined,
  email?: string,
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.removeItem(draftKey(uid));
    window.localStorage.removeItem(planKey(uid));
    window.localStorage.removeItem(remindKey(uid));
    window.localStorage.removeItem(todayQueueKey(uid));
    window.localStorage.removeItem(analyticsKey(uid));
    if (email) {
      window.localStorage.removeItem(`survey_completed_${email}`);
      window.localStorage.removeItem(`survey_answers_${email}`);
    }
  } catch {}
}
