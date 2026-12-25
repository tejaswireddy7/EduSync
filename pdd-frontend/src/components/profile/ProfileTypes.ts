export type CoverPresetId =
  | "aurora-mesh"
  | "accent-wave"
  | "emerald-grid"
  | "amber-glow"
  | "mono-dots";

export interface CoverPreset {
  id: CoverPresetId;
  label: string;
  gradient: string;
}

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: "aurora-mesh",
    label: "Indigo Mesh",
    gradient:
      "linear-gradient(135deg, color-mix(in srgb, var(--primary) 28%, var(--surface)), color-mix(in srgb, var(--accent) 20%, var(--surface-2)))",
  },
  {
    id: "accent-wave",
    label: "Prism Glow",
    gradient:
      "linear-gradient(120deg, color-mix(in srgb, var(--accent) 28%, var(--surface)), color-mix(in srgb, var(--primary) 18%, var(--surface)))",
  },
  {
    id: "emerald-grid",
    label: "Emerald Focus",
    gradient:
      "linear-gradient(135deg, color-mix(in srgb, var(--success) 26%, var(--surface)), color-mix(in srgb, var(--primary) 14%, var(--surface-2)))",
  },
  {
    id: "amber-glow",
    label: "Warm Horizon",
    gradient:
      "linear-gradient(135deg, color-mix(in srgb, var(--warning) 24%, var(--surface)), color-mix(in srgb, var(--accent) 16%, var(--surface-2)))",
  },
  {
    id: "mono-dots",
    label: "Clean Slate",
    gradient:
      "linear-gradient(135deg, var(--surface-2), color-mix(in srgb, var(--primary) 10%, var(--surface)))",
  },
];

export type SkillCategory = "Frontend" | "Tooling" | "Fundamentals";

export interface ProfileSkill {
  id: string;
  name: string;
  category: SkillCategory;
  proficiency: 1 | 2 | 3;
}

export interface ProfileProject {
  id: string;
  title: string;
  description: string;
  tech: string[];
  githubUrl?: string;
  liveUrl?: string;
  status: "in-progress" | "completed";
  coverToken: "primary" | "accent" | "success" | "warning";
  screenshotUrl?: string;
  createdAt: number;
}

export interface MentorEndorsement {
  id: string;
  mentorName: string;
  role: string;
  note: string;
  date: string;
}

export type BadgeRarity = "Common" | "Rare" | "Epic" | "Legendary";

export interface EnrichedAchievement {
  id: string;
  title: string;
  requirement: string;
  metric: "courses_completed" | "streak" | "xp" | string;
  threshold: number;
  currentValue: number;
  unlocked: boolean;
  earnedDate?: string;
  rarity: BadgeRarity;
  iconKey: "trophy" | "fire" | "bolt" | "mortarboard" | "stars";
}

export interface ProfileExtensionState {
  username: string;
  headline: string;
  location: string;
  targetRole: string;
  bio: string;
  coverPreset: CoverPresetId;
  avatarDataUrl?: string;
  openToOpportunities: boolean;
  links: {
    github?: string;
    linkedin?: string;
    website?: string;
  };
  skills: ProfileSkill[];
  projects: ProfileProject[];
  endorsements: MentorEndorsement[];
  streakSettings: {
    freezesAvailable: number;
    weekendPause: boolean;
  };
  privacy: {
    visibility: "private" | "connections" | "public";
    showEmail: boolean;
    showScores: boolean;
  };
  notifications: {
    quietHours: boolean;
    weeklyDigest: boolean;
  };
  strengthCelebrated?: boolean;
}

export function slugifyUsername(name: string, email: string): string {
  const base = (email ? email.split("@")[0] : name) || "student";
  return base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "student";
}

export function getDefaultProfileExtension(
  name: string,
  email: string,
  focusDomain: string,
): ProfileExtensionState {
  return {
    username: slugifyUsername(name, email),
    headline: `${focusDomain} Developer in training`,
    location: "",
    targetRole: `${focusDomain} Engineer`,
    bio: "",
    coverPreset: "aurora-mesh",
    openToOpportunities: true,
    links: {},
    skills: [],
    projects: [],
    endorsements: [],
    streakSettings: {
      freezesAvailable: 2,
      weekendPause: false,
    },
    privacy: {
      visibility: "public",
      showEmail: false,
      showScores: true,
    },
    notifications: {
      quietHours: false,
      weeklyDigest: true,
    },
    strengthCelebrated: false,
  };
}

export function loadProfileExtension(
  userId: string | undefined,
  name: string,
  email: string,
  focusDomain: string,
): ProfileExtensionState {
  const defaults = getDefaultProfileExtension(name, email, focusDomain);
  if (typeof window === "undefined" || !window.localStorage) return defaults;
  try {
    const raw = window.localStorage.getItem(`edusync_profile_ext_${userId || "guest"}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      links: { ...defaults.links, ...(parsed.links || {}) },
      streakSettings: { ...defaults.streakSettings, ...(parsed.streakSettings || {}) },
      privacy: { ...defaults.privacy, ...(parsed.privacy || {}) },
      notifications: { ...defaults.notifications, ...(parsed.notifications || {}) },
    };
  } catch {
    return defaults;
  }
}

export function saveProfileExtension(
  userId: string | undefined,
  next: ProfileExtensionState,
): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      `edusync_profile_ext_${userId || "guest"}`,
      JSON.stringify(next),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export interface RealActivityMetrics {
  assessmentsPassed: number;
  passedAssessmentsList: Array<{
    id: string;
    title: string;
    subject: string;
    skills: string[];
    score: number;
    date: string;
  }>;
  resourcesCompleted: number;
  openedResourcesCount: number;
  activityEvents: Array<{
    id: string;
    type: "course" | "assessment" | "resource" | "streak";
    title: string;
    detail: string;
    timestamp: number;
  }>;
}

export function readRealActivityMetrics(
  userId: string | undefined,
  focusDomain: string,
  enrolledCourses: any[],
  streak: number,
  xp: number,
): RealActivityMetrics {
  const passedAssessmentsList: RealActivityMetrics["passedAssessmentsList"] = [];
  let resourcesCompleted = 0;
  let openedResourcesCount = 0;
  const events: RealActivityMetrics["activityEvents"] = [];

  if (typeof window !== "undefined" && window.localStorage && userId) {
    // Read assessments across domains cached in localStorage
    const domains = Array.from(new Set([focusDomain, "Frontend", "Backend", "Mobile", "AI"]));
    const seenAssIds = new Set<string>();
    for (const dom of domains) {
      try {
        const raw = window.localStorage.getItem(`assessments_${userId}_${dom}`);
        if (!raw) continue;
        const list = JSON.parse(raw);
        if (!Array.isArray(list)) continue;
        for (const a of list) {
          if (!a || seenAssIds.has(a.id)) continue;
          seenAssIds.add(a.id);
          if (a.status === "submitted") {
            const score = typeof a.score === "number" ? a.score : 85;
            passedAssessmentsList.push({
              id: a.id,
              title: a.title,
              subject: a.subject || dom,
              skills: Array.isArray(a.skills) ? a.skills : [a.subject || dom],
              score,
              date: a.submitted_at || a.due_date || "Recently",
            });
            events.push({
              id: `ass_${a.id}`,
              type: "assessment",
              title: `Submitted ${a.title}`,
              detail: `Score ${score}% · ${a.subject || dom}`,
              timestamp: a.submitted_at ? new Date(a.submitted_at).getTime() : Date.now() - 86400000,
            });
          }
        }
      } catch {
        // Ignore malformed localStorage cache
      }
    }

    // Read Resource Hub progress
    try {
      const libRaw = window.localStorage.getItem(`edusync_resource_library_${userId}`);
      if (libRaw) {
        const lib = JSON.parse(libRaw);
        const progressMap = lib.progressMap || {};
        const openedHistory = Array.isArray(lib.openedHistory) ? lib.openedHistory : [];
        openedResourcesCount = openedHistory.length;
        resourcesCompleted = Object.values(progressMap).filter(
          (status) => status === "completed",
        ).length;
        openedHistory.slice(0, 4).forEach((item: any, idx: number) => {
          events.push({
            id: `res_${item.id}_${idx}`,
            type: "resource",
            title:
              progressMap[item.id] === "completed"
                ? "Completed study resource"
                : "Opened study resource",
            detail: item.id.replace(/^ai_web_/, "").replace(/_/g, " "),
            timestamp: item.openedAt || Date.now() - (idx + 1) * 3600000,
          });
        });
      }
    } catch {
      // Ignore parse error
    }
  }

  for (const c of enrolledCourses || []) {
    if (c.progress > 0) {
      events.push({
        id: `course_${c.title}`,
        type: "course",
        title: c.progress === 100 ? `Completed ${c.title}` : `Studied ${c.title}`,
        detail: `${c.progress}% complete · ${c.subject}`,
        timestamp: Date.now() - 7200000,
      });
    }
  }

  if (streak > 0 || xp > 0) {
    events.push({
      id: "streak_active",
      type: "streak",
      title: `${streak} ${streak === 1 ? "day" : "days"} study streak`,
      detail: `${xp.toLocaleString()} total XP earned`,
      timestamp: Date.now() - 1800000,
    });
  }

  events.sort((a, b) => b.timestamp - a.timestamp);

  return {
    assessmentsPassed: passedAssessmentsList.length,
    passedAssessmentsList,
    resourcesCompleted,
    openedResourcesCount,
    activityEvents: events.slice(0, 8),
  };
}

export function getBadgeRarity(threshold: number, metric: string): BadgeRarity {
  if (metric === "xp" && threshold >= 5000) return "Legendary";
  if ((metric === "streak" && threshold >= 30) || (metric === "courses_completed" && threshold >= 5)) {
    return "Epic";
  }
  if ((metric === "streak" && threshold >= 7) || threshold >= 1000 || threshold >= 2) {
    return "Rare";
  }
  return "Common";
}
