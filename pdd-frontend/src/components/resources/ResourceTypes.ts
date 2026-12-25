import { CuratedResource } from "@/lib/ai-resource-curator";

export type ResourceKind =
  | "Docs"
  | "Course"
  | "Interactive"
  | "Roadmap"
  | "Repo"
  | "Book"
  | "PDF";

export type ResourceProgressState = "not-started" | "in-progress" | "completed";

export type ResourceBrowseTab =
  | "all"
  | "curated"
  | "community"
  | "saved"
  | "recent";

export type ResourceViewMode = "grid" | "list" | "compact";

export type ResourceSortOption = "relevant" | "newest" | "shortest" | "alphabetical";

export interface EnrichedResource extends CuratedResource {
  kind: ResourceKind;
  estimatedMinutes: number;
  isFree: boolean;
  createdAt?: number;
  isNew: boolean;
  isPendingReview?: boolean;
  domainHost?: string;
  whatYouWillLearn: string[];
  prerequisites: string;
}

export interface ResourceCollection {
  id: string;
  name: string;
  emoji: string;
  colorToken: "primary" | "accent" | "success" | "warning";
  isPublic: boolean;
  isCustom?: boolean;
  resourceIds: string[];
}

export interface TodayPlanItem {
  id: string;
  title: string;
  estimatedMinutes: number;
  source: string;
  url?: string;
  addedAt: number;
  completed: boolean;
}

export const KIND_META: Record<
  ResourceKind,
  { label: string; accentVar: string; tone: "primary" | "accent" | "success" | "warning" }
> = {
  Docs: { label: "Docs", accentVar: "var(--primary)", tone: "primary" },
  Course: { label: "Course", accentVar: "var(--accent)", tone: "accent" },
  Interactive: { label: "Interactive", accentVar: "var(--success)", tone: "success" },
  Roadmap: { label: "Roadmap", accentVar: "var(--warning)", tone: "warning" },
  Repo: { label: "Repo", accentVar: "var(--text)", tone: "primary" },
  Book: { label: "Book", accentVar: "var(--accent)", tone: "accent" },
  PDF: { label: "PDF", accentVar: "var(--danger)", tone: "warning" },
};

export function inferResourceKind(r: CuratedResource): ResourceKind {
  const titleLower = r.title.toLowerCase();
  const urlLower = (r.url || "").toLowerCase();
  if (titleLower.includes("handbook") || titleLower.includes("manual")) {
    return "Book";
  }
  if (r.type === "PDF") {
    return "PDF";
  }
  if (urlLower.includes("github.com") || titleLower.includes("repo")) return "Repo";
  if (titleLower.includes("roadmap") || titleLower.includes("architecture")) return "Roadmap";
  if (
    titleLower.includes("playground") ||
    titleLower.includes("interactive") ||
    titleLower.includes("froggy") ||
    r.type === "Project"
  ) {
    return "Interactive";
  }
  if (r.type === "Slides" || (r.video_url && !r.url)) return "Course";
  if (r.type === "Notes") return "Docs";
  return "Docs";
}

export function isValidPublishedResource(r: { title?: string; description?: string; url?: string; fileContent?: string }): boolean {
  const title = (r.title || "").trim();
  if (title.length < 4) return false;
  if (title.toUpperCase() === "ABD" || title.toUpperCase() === "TEST") return false;
  return true;
}

export function getDisplaySource(r: CuratedResource, domainHost?: string): string {
  const author = (r.author || "").trim();
  const blocked = [
    "react core team",
    "web standards collective",
    "microsoft typescript team",
    "edusync ai coach",
    "edusync ai curator",
  ];
  if (author && !blocked.includes(author.toLowerCase())) {
    return author;
  }
  if (domainHost) return domainHost;
  return r.is_ai_curated ? "Curated web resource" : "Community upload";
}

export function inferEstimatedMinutes(r: CuratedResource): number {
  const kind = inferResourceKind(r);
  if (kind === "Course") return 35;
  if (kind === "PDF" || kind === "Book") return 25;
  if (kind === "Interactive") return 30;
  if (kind === "Roadmap") return 20;
  return 15;
}

export function getHostFromUrl(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

export function getFaviconUrl(url?: string): string | undefined {
  const host = getHostFromUrl(url);
  if (!host) return undefined;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=32`;
}

export function enrichResource(
  r: CuratedResource,
  opts: { pendingIds: Set<string>; activeUserId?: string | null },
): EnrichedResource {
  const kind = inferResourceKind(r);
  const estimatedMinutes = inferEstimatedMinutes(r);
  const host = getHostFromUrl(r.url);
  const rawCreated = (r as any).createdAt || (r as any).created_at;
  const createdMs = rawCreated ? new Date(rawCreated).getTime() : undefined;
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const isRecentUpload =
    typeof r.id === "string" && r.id.startsWith("uploaded_")
      ? Date.now() - Number(r.id.split("_")[1] || 0) <= sevenDaysMs
      : false;
  const isNew = Boolean(
    (createdMs && !Number.isNaN(createdMs) && Date.now() - createdMs <= sevenDaysMs) ||
      isRecentUpload,
  );
  const isPendingReview =
    opts.pendingIds.has(r.id) && Boolean(opts.activeUserId && r.userId === opts.activeUserId);

  const tags = (r.tags || []).slice(0, 3);
  const topicName = r.subject || "core concepts";
  const whatYouWillLearn = [
    `Core patterns and production workflows in ${topicName}`,
    tags.length > 0
      ? `Hands-on concepts covering ${tags.join(", ")}`
      : `Practical implementation guidance at the ${r.level} level`,
    `Key pitfalls, trade-offs, and patterns used by hiring teams`,
  ];

  const prerequisites =
    r.level === "Beginner"
      ? "No prior experience required — ideal starting point."
      : r.level === "Intermediate"
        ? `Basic familiarity with ${topicName} fundamentals recommended.`
        : `Solid grounding in ${topicName} architecture and workflows.`;

  return {
    ...r,
    kind,
    estimatedMinutes,
    isFree: true,
    createdAt: createdMs,
    isNew,
    isPendingReview,
    domainHost: host,
    whatYouWillLearn,
    prerequisites,
  };
}

export interface ResourceLibraryState {
  savedIds: string[];
  dismissedIds: string[];
  openedHistory: Array<{ id: string; openedAt: number }>;
  progressMap: Record<string, ResourceProgressState>;
  notesMap: Record<string, string>;
  customCollections: ResourceCollection[];
  recentSearches: string[];
  pendingIds: string[];
  xpAwardedIds: string[];
}

const DEFAULT_LIBRARY_STATE: ResourceLibraryState = {
  savedIds: [],
  dismissedIds: [],
  openedHistory: [],
  progressMap: {},
  notesMap: {},
  customCollections: [],
  recentSearches: [],
  pendingIds: [],
  xpAwardedIds: [],
};

export function getLibraryStorageKey(userId?: string | null): string {
  return `edusync_resource_library_${userId || "guest"}`;
}

export function loadLibraryState(userId?: string | null): ResourceLibraryState {
  if (typeof window === "undefined" || !window.localStorage) return DEFAULT_LIBRARY_STATE;
  try {
    const raw = window.localStorage.getItem(getLibraryStorageKey(userId));
    if (!raw) return DEFAULT_LIBRARY_STATE;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_LIBRARY_STATE, ...parsed };
  } catch {
    return DEFAULT_LIBRARY_STATE;
  }
}

export function saveLibraryState(userId: string | null | undefined, next: ResourceLibraryState) {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(getLibraryStorageKey(userId), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function addResourceToTodayPlan(
  userId: string | null | undefined,
  resource: EnrichedResource,
): TodayPlanItem[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  const key = `edusync_today_plan_${userId || "guest"}`;
  let existing: TodayPlanItem[] = [];
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) existing = JSON.parse(raw);
  } catch {
    existing = [];
  }
  if (existing.some((item) => item.id === resource.id)) {
    return existing;
  }
  const nextItem: TodayPlanItem = {
    id: resource.id,
    title: resource.title,
    estimatedMinutes: resource.estimatedMinutes,
    source: resource.author || resource.domainHost || "Resource Hub",
    url: resource.url,
    addedAt: Date.now(),
    completed: false,
  };
  const next = [nextItem, ...existing];
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
