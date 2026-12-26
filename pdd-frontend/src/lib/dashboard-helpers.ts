/**
 * Pure Read-Only Dashboard Helpers:
 * - Honest Deadline Parsing & Formatting (shared logic with Assessments)
 * - Deterministic Career Readiness & Alternative Role Match Overlap
 * - This Week Activity / Streak / Next-Badges Calculator
 * - Up-Next Hero Action Selector & Per-User Section Layout Preferences
 * - Offline Cache Size Calculator
 *
 * IMPORTANT: Every helper here is strictly read-only — zero XP/penalty writes.
 */
import { parseDeadlineWithYear } from "./xp-rules.ts";
import {
  ROLE_SKILLS_REQUIREMENTS,
  SKILL_NAME_BY_ID,
} from "./onboarding-engine.ts";
import { getCourseVideoModules } from "./course-catalog.ts";

export type DashboardSectionId =
  | "up_next"
  | "learning_deadlines"
  | "recommended"
  | "career_readiness"
  | "this_week"
  | "resource_strip";

export interface DashboardSectionPref {
  id: DashboardSectionId;
  label: string;
  visible: boolean;
}

export const DEFAULT_DASHBOARD_LAYOUT: DashboardSectionPref[] = [
  { id: "up_next", label: "Up next", visible: true },
  { id: "learning_deadlines", label: "Continue learning & Deadlines", visible: true },
  { id: "recommended", label: "Recommended for you", visible: true },
  { id: "career_readiness", label: "Career readiness", visible: true },
  { id: "this_week", label: "This week (XP, streak & badges)", visible: true },
  { id: "resource_strip", label: "From the Resource Hub", visible: true },
];

export function loadDashboardLayout(uid?: string): DashboardSectionPref[] {
  if (typeof window === "undefined" || !window.localStorage) {
    return DEFAULT_DASHBOARD_LAYOUT;
  }
  try {
    const raw = window.localStorage.getItem(`edusync_dashboard_layout_${uid || "guest"}`);
    if (!raw) return DEFAULT_DASHBOARD_LAYOUT;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_DASHBOARD_LAYOUT;

    const validMap = new Map(DEFAULT_DASHBOARD_LAYOUT.map((d) => [d.id, d]));
    const restored: DashboardSectionPref[] = [];
    const seen = new Set<string>();

    for (const item of parsed) {
      if (item && validMap.has(item.id) && !seen.has(item.id)) {
        seen.add(item.id);
        restored.push({
          id: item.id,
          label: validMap.get(item.id)!.label,
          visible: typeof item.visible === "boolean" ? item.visible : true,
        });
      }
    }
    for (const def of DEFAULT_DASHBOARD_LAYOUT) {
      if (!seen.has(def.id)) restored.push(def);
    }
    return restored;
  } catch {
    return DEFAULT_DASHBOARD_LAYOUT;
  }
}

export function saveDashboardLayout(
  uid: string | undefined,
  layout: DashboardSectionPref[],
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      `edusync_dashboard_layout_${uid || "guest"}`,
      JSON.stringify(layout),
    );
  } catch {}
}

export interface DashboardDeadlineItem {
  id: string;
  title: string;
  type: string;
  subject: string;
  status: "open" | "in-progress" | "submitted";
  progress: number;
  weekday: string;
  day: string;
  month: string;
  fullDateWithYear: string;
  relativeLabel: string;
  isOverdue: boolean;
  timeLimitLabel: string | null;
  xpReward: number;
  dueTimestamp: number;
}

export function formatDeadlineDateParts(
  dueDateInput: string | Date | null | undefined,
  nowMs: number = Date.now(),
): {
  dueDate: Date | null;
  weekday: string;
  day: string;
  month: string;
  fullDateWithYear: string;
  relativeLabel: string;
  isOverdue: boolean;
} {
  let d: Date | null = null;
  if (dueDateInput instanceof Date) {
    d = Number.isNaN(dueDateInput.getTime()) ? null : dueDateInput;
  } else if (typeof dueDateInput === "string" && dueDateInput.trim()) {
    const isoAttempt = new Date(dueDateInput);
    if (!Number.isNaN(isoAttempt.getTime()) && /\d{4}-\d{2}-\d{2}/.test(dueDateInput)) {
      d = isoAttempt;
    } else {
      d = parseDeadlineWithYear(dueDateInput, new Date(nowMs));
    }
  }

  if (!d) {
    return {
      dueDate: null,
      weekday: "TBD",
      day: "--",
      month: "OPEN",
      fullDateWithYear: "Flexible deadline",
      relativeLabel: "Self-paced",
      isOverdue: false,
    };
  }

  const weekday = d
    .toLocaleDateString("en-US", { weekday: "short" })
    .toUpperCase();
  const day = String(d.getDate()).padStart(2, "0");
  const month = d
    .toLocaleDateString("en-US", { month: "short" })
    .toUpperCase();
  const fullDateWithYear = d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const startOfNow = new Date(nowMs);
  startOfNow.setHours(0, 0, 0, 0);
  const startOfDue = new Date(d);
  startOfDue.setHours(0, 0, 0, 0);
  const diffDays = Math.round((startOfDue.getTime() - startOfNow.getTime()) / 86_400_000);

  let relativeLabel = fullDateWithYear;
  let isOverdue = false;
  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    relativeLabel = abs === 1 ? "1 day overdue" : `${abs} days overdue`;
    isOverdue = true;
  } else if (diffDays === 0) {
    relativeLabel = "due today";
  } else if (diffDays === 1) {
    relativeLabel = "due tomorrow";
  } else {
    relativeLabel = `in ${diffDays} days`;
  }

  return {
    dueDate: d,
    weekday,
    day,
    month,
    fullDateWithYear,
    relativeLabel,
    isOverdue,
  };
}

export function prepareDashboardDeadlines(
  rawAssessments: any[],
  nowMs: number = Date.now(),
  limit: number = 4,
): DashboardDeadlineItem[] {
  if (!Array.isArray(rawAssessments) || rawAssessments.length === 0) return [];

  const openItems = rawAssessments.filter((a) => a && a.status !== "submitted");
  const mapped: DashboardDeadlineItem[] = openItems.map((a) => {
    const dateInfo = formatDeadlineDateParts(
      a.due_date || a.deadline || a.start_date,
      nowMs,
    );
    const qCount = Array.isArray(a.questions) ? a.questions.length : 0;
    const estMins =
      typeof a.estimatedMinutes === "number" && a.estimatedMinutes > 0
        ? a.estimatedMinutes
        : qCount > 0
          ? qCount * 2
          : null;

    return {
      id: String(a.id),
      title: String(a.title || "Untitled Assessment"),
      type: String(a.type || "Quiz"),
      subject: String(a.subject || "General"),
      status: a.status === "in-progress" ? "in-progress" : "open",
      progress: Number(a.progress) || 0,
      weekday: dateInfo.weekday,
      day: dateInfo.day,
      month: dateInfo.month,
      fullDateWithYear: dateInfo.fullDateWithYear,
      relativeLabel: dateInfo.relativeLabel,
      isOverdue: dateInfo.isOverdue,
      timeLimitLabel: estMins ? `${estMins} min` : null,
      xpReward: typeof a.xp_reward === "number" ? a.xp_reward : typeof a.xpReward === "number" ? a.xpReward : 800,
      dueTimestamp: dateInfo.dueDate ? dateInfo.dueDate.getTime() : Number.MAX_SAFE_INTEGER,
    };
  });

  mapped.sort((a, b) => a.dueTimestamp - b.dueTimestamp);
  return mapped.slice(0, limit);
}

export interface DashboardCourseItem {
  title: string;
  subject: string;
  domain: string;
  progress: number;
  time: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  lessonCount: number;
  completedLessons: number;
  reason?: string;
  isEngineRecommended: boolean;
  lastActivityAt: number;
}

export function prepareDashboardCourses(
  enrolledRaw: any[],
  recommendedRaw: any[],
  activePlanItems: Array<{ courseTitle: string; reason: string }> = [],
): {
  inProgress: DashboardCourseItem[];
  recommended: DashboardCourseItem[];
} {
  const planReasonByTitle = new Map(
    activePlanItems.map((i) => [i.courseTitle.toLowerCase(), i.reason]),
  );

  const normalize = (c: any, fromPlanOrEngine: boolean): DashboardCourseItem => {
    const title = String(c.title || "Course");
    const modules = getCourseVideoModules(title);
    const lessonCount = modules ? Math.max(1, modules.length) : 1;
    const progress = Math.max(0, Math.min(100, Math.round(Number(c.progress) || 0)));
    const completedLessons = Math.round((progress / 100) * lessonCount);
    const storedReason =
      planReasonByTitle.get(title.toLowerCase()) ||
      c.reason ||
      (c.ai && c.subject ? `Builds depth in ${c.subject} for your pathway.` : undefined);

    return {
      title,
      subject: String(c.subject || "Course"),
      domain: String(c.domain || c.subject || "Frontend"),
      progress,
      time: String(c.time || "3 hrs"),
      difficulty:
        c.difficulty === "Advanced" || c.difficulty === "Intermediate"
          ? c.difficulty
          : "Beginner",
      lessonCount,
      completedLessons,
      reason: storedReason,
      isEngineRecommended: Boolean(fromPlanOrEngine && (c.ai || storedReason)),
      lastActivityAt: Number(c.lastActivityAt) || (progress > 0 ? progress : 0),
    };
  };

  const inProgress = (Array.isArray(enrolledRaw) ? enrolledRaw : [])
    .filter(Boolean)
    .map((c) => normalize(c, false))
    .filter((c) => c.progress < 100)
    .sort((a, b) => b.lastActivityAt - a.lastActivityAt || b.progress - a.progress);

  const enrolledTitles = new Set(
    (Array.isArray(enrolledRaw) ? enrolledRaw : []).map((c) =>
      String(c?.title || "").toLowerCase(),
    ),
  );

  const recommended = (Array.isArray(recommendedRaw) ? recommendedRaw : [])
    .filter((c) => c && !enrolledTitles.has(String(c.title || "").toLowerCase()))
    .map((c) => normalize(c, true));

  return { inProgress, recommended };
}

export interface CareerSkillGapItem {
  skillId: string;
  skillName: string;
  currentLevel: number;
  requiredLevel: number;
  pct: number;
}

export interface AlternativeRoleMatch {
  role: string;
  matchPct: number;
  topSkills: string[];
}

export interface CareerReadinessResult {
  hasEnoughData: boolean;
  targetRole: string;
  readinessPct: number | null;
  skillsNeeded: CareerSkillGapItem[];
  alternativeRoles: AlternativeRoleMatch[];
  nextBestStep: {
    label: string;
    detail: string;
    route: "/onboarding" | "/assessments" | "/course-learn";
    courseTitle?: string;
  };
  formulaExplanation: string;
}

function computeWeightedOverlapPct(
  role: string,
  userSkillLevels: Record<string, number>,
): number {
  const reqs = ROLE_SKILLS_REQUIREMENTS[role];
  if (!reqs || reqs.length === 0) return 0;
  let weightedEarned = 0;
  let weightedTotal = 0;
  for (const r of reqs) {
    const req = Math.max(1, r.requiredLevel);
    const cur = Math.max(0, Math.min(req, userSkillLevels[r.skillId] ?? 0));
    weightedEarned += cur * r.weight;
    weightedTotal += req * r.weight;
  }
  if (weightedTotal <= 0) return 0;
  return Math.round((weightedEarned / weightedTotal) * 100);
}

/**
 * Single source of truth for Career Readiness.
 * Requires >= 2 verified/self-rated skills (or graded assessments) before showing percentages.
 */
export function computeCareerReadiness(input: {
  targetRole: string;
  userSkillLevels: Record<string, number>;
  careerFitScore: number | null;
  assessmentsPassed: number;
  nextCourseTitle?: string;
  nextAssessmentTitle?: string;
}): CareerReadinessResult {
  const ratedSkillEntries = Object.entries(input.userSkillLevels).filter(
    ([, level]) => typeof level === "number" && level > 0,
  );
  const formulaExplanation =
    "Calculated from weighted overlap between your verified/self-rated skills and each role's required proficiency levels (sum of min(your level, target) × skill weight).";

  const hasEnoughData =
    ratedSkillEntries.length >= 2 || input.assessmentsPassed >= 1 || input.careerFitScore !== null;

  const targetRole = input.targetRole || "Frontend Developer";
  const reqs =
    ROLE_SKILLS_REQUIREMENTS[targetRole] ||
    ROLE_SKILLS_REQUIREMENTS["Frontend Developer"];

  if (!hasEnoughData) {
    return {
      hasEnoughData: false,
      targetRole,
      readinessPct: null,
      skillsNeeded: reqs.slice(0, 3).map((r) => ({
        skillId: r.skillId,
        skillName: SKILL_NAME_BY_ID[r.skillId] || r.skillId,
        currentLevel: 0,
        requiredLevel: r.requiredLevel,
        pct: 0,
      })),
      alternativeRoles: [],
      nextBestStep: {
        label: "Take skill check",
        detail: "Rate 2+ skills or pass your first assessment to unlock match scores.",
        route: "/onboarding",
      },
      formulaExplanation,
    };
  }

  const skillGapOverlap = computeWeightedOverlapPct(targetRole, input.userSkillLevels);
  const readinessPct =
    input.careerFitScore !== null && ratedSkillEntries.length < 2
      ? input.careerFitScore
      : input.careerFitScore !== null
        ? Math.round(input.careerFitScore * 0.5 + skillGapOverlap * 0.5)
        : skillGapOverlap;

  const skillsNeeded: CareerSkillGapItem[] = reqs
    .map((r) => {
      const cur = Math.max(0, input.userSkillLevels[r.skillId] ?? 0);
      const pct = Math.min(100, Math.round((cur / Math.max(1, r.requiredLevel)) * 100));
      return {
        skillId: r.skillId,
        skillName: SKILL_NAME_BY_ID[r.skillId] || r.skillId,
        currentLevel: cur,
        requiredLevel: r.requiredLevel,
        pct,
      };
    })
    .filter((s) => s.currentLevel < s.requiredLevel)
    .slice(0, 3);

  const alternativeRoles: AlternativeRoleMatch[] =
    ratedSkillEntries.length >= 2
      ? Object.keys(ROLE_SKILLS_REQUIREMENTS)
          .filter((r) => r !== targetRole)
          .map((role) => ({
            role,
            matchPct: computeWeightedOverlapPct(role, input.userSkillLevels),
            topSkills: ROLE_SKILLS_REQUIREMENTS[role]
              .slice(0, 3)
              .map((s) => SKILL_NAME_BY_ID[s.skillId] || s.skillId),
          }))
          .filter((m) => m.matchPct > 0)
          .sort((a, b) => b.matchPct - a.matchPct)
          .slice(0, 3)
      : [];

  const nextBestStep = input.nextCourseTitle
    ? {
        label: `Continue ${input.nextCourseTitle}`,
        detail: skillsNeeded[0]
          ? `Targets ${skillsNeeded[0].skillName} needed for ${targetRole}.`
          : `Advances your ${targetRole} readiness.`,
        route: "/course-learn" as const,
        courseTitle: input.nextCourseTitle,
      }
    : input.nextAssessmentTitle
      ? {
          label: `Verify with ${input.nextAssessmentTitle}`,
          detail: "Verified assessment scores raise your Career Fit Score directly.",
          route: "/assessments" as const,
        }
      : {
          label: "Build your pathway",
          detail: "Select a course to start building measurable skills.",
          route: "/onboarding" as const,
        };

  return {
    hasEnoughData: true,
    targetRole,
    readinessPct,
    skillsNeeded,
    alternativeRoles,
    nextBestStep,
    formulaExplanation,
  };
}

export interface UpNextAction {
  kind: "plan_session" | "in_progress_course" | "assessment" | "empty";
  title: string;
  why: string;
  durationLabel: string | null;
  xpReward: number | null;
  ctaLabel: string;
  route: "/course-learn" | "/assessments" | "/onboarding";
  courseTitle?: string;
}

export function pickDashboardUpNext(input: {
  activePlanSession?: { courseTitle: string; durationMinutes: number; day: string } | null;
  topInProgressCourse?: DashboardCourseItem | null;
  nearestDeadline?: DashboardDeadlineItem | null;
}): UpNextAction {
  if (input.activePlanSession) {
    return {
      kind: "plan_session",
      title: input.activePlanSession.courseTitle,
      why: `Scheduled next in your study plan (${input.activePlanSession.day})`,
      durationLabel: `${input.activePlanSession.durationMinutes} min session`,
      xpReward: 50,
      ctaLabel: "Resume plan session",
      route: "/course-learn",
      courseTitle: input.activePlanSession.courseTitle,
    };
  }

  if (input.topInProgressCourse) {
    const c = input.topInProgressCourse;
    return {
      kind: "in_progress_course",
      title: c.title,
      why: `In progress · ${c.progress}% complete (Lesson ${Math.max(1, c.completedLessons)} of ${c.lessonCount})`,
      durationLabel: c.time,
      xpReward: 100,
      ctaLabel: "Resume course",
      route: "/course-learn",
      courseTitle: c.title,
    };
  }

  if (input.nearestDeadline) {
    const d = input.nearestDeadline;
    return {
      kind: "assessment",
      title: d.title,
      why: d.isOverdue
        ? `Catch up · ${d.relativeLabel} (${d.fullDateWithYear})`
        : `Nearest upcoming assessment · ${d.relativeLabel}`,
      durationLabel: d.timeLimitLabel,
      xpReward: d.xpReward,
      ctaLabel: d.status === "in-progress" ? "Continue assessment" : "Start assessment",
      route: "/assessments",
    };
  }

  return {
    kind: "empty",
    title: "Choose your first course",
    why: "Pick a role pathway or explore the catalog to unlock your personalised schedule.",
    durationLabel: "3 min setup",
    xpReward: null,
    ctaLabel: "Build my pathway",
    route: "/onboarding",
  };
}

export interface OfflineCacheStats {
  fileCount: number;
  sizeMb: number;
  formattedSize: string;
}

export function computeOfflineCacheStats(
  cachedMaterials: Array<{ title: string; url: string; cachedAt: number }> = [],
): OfflineCacheStats {
  let bytes = 0;
  try {
    bytes += new Blob([JSON.stringify(cachedMaterials)]).size;
  } catch {
    bytes += JSON.stringify(cachedMaterials).length;
  }
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith("edusync_") || k.startsWith("cached_") || k.startsWith("assessments_"))) {
          const val = window.localStorage.getItem(k) || "";
          bytes += (k.length + val.length) * 2;
        }
      }
    } catch {}
  }
  const sizeMb = Math.round((bytes / (1024 * 1024)) * 100) / 100;
  const formattedSize = sizeMb < 0.01 ? "< 0.01 MB" : `${sizeMb.toFixed(2)} MB`;
  return {
    fileCount: cachedMaterials.length,
    sizeMb,
    formattedSize,
  };
}
