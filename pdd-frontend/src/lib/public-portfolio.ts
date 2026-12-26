/**
 * Public Portfolio Persistence, Validation & Privacy Gate Helpers (/u/:username).
 * Strictly excludes email, enforces https:// links, reserves protected handles,
 * and nulls score columns when show_scores is false.
 */

export type PortfolioVisibility = "private" | "connections" | "public";

export const RESERVED_PORTFOLIO_USERNAMES = new Set<string>([
  "admin",
  "api",
  "settings",
  "u",
  "login",
  "signup",
  "auth",
  "onboarding",
  "profile",
  "assessments",
  "evaluation",
  "resources",
  "chat",
  "courses",
  "dashboard",
  "privacy",
  "terms",
  "help",
  "support",
  "system",
  "root",
  "null",
  "undefined",
  "www",
  "static",
  "assets",
]);

const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9_-]{1,30}[a-z0-9])$/;

export function validatePortfolioUsername(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = String(raw || "").trim().toLowerCase();
  if (normalized.length < 3 || normalized.length > 32) {
    return {
      valid: false,
      normalized,
      error: "Username must be between 3 and 32 characters.",
    };
  }
  if (!USERNAME_PATTERN.test(normalized)) {
    return {
      valid: false,
      normalized,
      error:
        "Username may contain lowercase letters, numbers, hyphens, or underscores, and must start and end with a letter or number.",
    };
  }
  if (RESERVED_PORTFOLIO_USERNAMES.has(normalized)) {
    return {
      valid: false,
      normalized,
      error: `"${normalized}" is reserved and cannot be used.`,
    };
  }
  return { valid: true, normalized };
}

export function sanitizeHttpsUrl(raw?: string | null): string | null {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidOptionalHttpsUrl(raw?: string | null): boolean {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return true;
  return sanitizeHttpsUrl(trimmed) !== null;
}

export interface PublicPortfolioRecord {
  username: string;
  user_id?: string;
  visibility: PortfolioVisibility;
  name: string;
  headline?: string;
  location?: string;
  target_role?: string;
  focus_domain?: string;
  proficiency?: string;
  bio?: string;
  open_to_opportunities: boolean;
  github_url?: string | null;
  linkedin_url?: string | null;
  website_url?: string | null;
  skills: Array<{ id?: string; name: string; category: string; proficiency: number }>;
  projects: Array<{
    id: string;
    title: string;
    description: string;
    tech: string[];
    githubUrl?: string;
    liveUrl?: string;
    status?: string;
  }>;
  badges: Array<{ title: string; requirement?: string; rarity?: string }>;
  show_scores: boolean;
  xp: number;
  streak: number;
  courses_completed: number;
  assessments_passed: number | null;
  career_fit_score: number | null;
  updated_at?: string;
}

/**
 * Normalizes a portfolio payload for DB/cache persistence:
 * - strips email
 * - enforces https:// only URLs
 * - nulls score fields whenever show_scores is false (matching the DB trigger)
 */
export function sanitizePortfolioRecord(
  record: PublicPortfolioRecord,
): PublicPortfolioRecord {
  const { email: _ignored, ...rest } = record as PublicPortfolioRecord & { email?: unknown };
  const hideScores = !rest.show_scores;
  return {
    ...rest,
    username: String(rest.username || "").trim().toLowerCase(),
    github_url: sanitizeHttpsUrl(rest.github_url),
    linkedin_url: sanitizeHttpsUrl(rest.linkedin_url),
    website_url: sanitizeHttpsUrl(rest.website_url),
    assessments_passed: hideScores ? null : rest.assessments_passed ?? null,
    career_fit_score: hideScores ? null : rest.career_fit_score ?? null,
  };
}

const LOCAL_PUBLIC_KEY = (username: string) =>
  `edusync_public_portfolio_${username.trim().toLowerCase()}`;

export function savePublicPortfolioLocal(record: PublicPortfolioRecord): void {
  if (typeof window === "undefined" || !window.localStorage || !record.username) return;
  try {
    const clean = sanitizePortfolioRecord(record);
    window.localStorage.setItem(LOCAL_PUBLIC_KEY(clean.username), JSON.stringify(clean));
  } catch {}
}

export function loadPublicPortfolioLocal(username: string): PublicPortfolioRecord | null {
  if (typeof window === "undefined" || !window.localStorage || !username) return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_PUBLIC_KEY(username));
    if (!raw) return null;
    return sanitizePortfolioRecord(JSON.parse(raw) as PublicPortfolioRecord);
  } catch {
    return null;
  }
}

export function evaluatePortfolioAccess(
  record: PublicPortfolioRecord | null,
  viewerUserId?: string | null,
  options?: { viewerIsAcceptedConnection?: boolean },
):
  | { status: "not_found" }
  | { status: "private"; username: string; reason: "private" | "connections" }
  | { status: "visible"; portfolio: PublicPortfolioRecord; isOwner: boolean } {
  if (!record) {
    return { status: "not_found" };
  }
  const clean = sanitizePortfolioRecord(record);
  const isOwner = Boolean(viewerUserId && clean.user_id && viewerUserId === clean.user_id);

  if (!isOwner) {
    if (clean.visibility === "private") {
      return { status: "private", username: clean.username, reason: "private" };
    }
    if (clean.visibility === "connections" && !options?.viewerIsAcceptedConnection) {
      return { status: "private", username: clean.username, reason: "connections" };
    }
  }

  // Client never relies on score columns when show_scores is false
  const safePortfolio: PublicPortfolioRecord =
    !clean.show_scores
      ? { ...clean, career_fit_score: null, assessments_passed: null }
      : clean;
  return { status: "visible", portfolio: safePortfolio, isOwner };
}
