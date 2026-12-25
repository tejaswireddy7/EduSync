/**
 * Shared formatting, pluralization, percentage, timezone-safe date & streak helpers
 */

export function pluralize(count: number, singular: string, plural?: string): string {
  const safe = Number.isFinite(count) ? count : 0;
  const form = safe === 1 ? singular : plural || `${singular}s`;
  return `${safe} ${form}`;
}

export function formatCompactNumber(value: unknown): string {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || Number.isNaN(num)) return "0";
  const abs = Math.abs(num);
  if (abs >= 1_000_000) {
    const formatted = (num / 1_000_000).toFixed(1).replace(/\.0$/, "");
    return `${formatted}M`;
  }
  if (abs >= 1_000) {
    const formatted = (num / 1_000).toFixed(1).replace(/\.0$/, "");
    return `${formatted}k`;
  }
  return String(Math.round(num));
}

export function computeSafePercentage(numerator: unknown, denominator: unknown): number {
  const num = typeof numerator === "number" ? numerator : Number(numerator);
  const den = typeof denominator === "number" ? denominator : Number(denominator);
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((num / den) * 100)));
}

export function formatDateWithYear(dateInput?: string | number | Date | null): string {
  if (!dateInput) return "No date";
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "No date";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatRelativeTime(
  dateInput?: string | number | Date | null,
  now: Date = new Date(),
): string {
  if (!dateInput) return "";
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  const diffMs = d.getTime() - now.getTime();
  const absMinutes = Math.round(Math.abs(diffMs) / 60000);
  if (absMinutes < 1) return "Just now";
  if (absMinutes < 60) {
    return diffMs < 0 ? `${absMinutes}m ago` : `in ${absMinutes}m`;
  }
  const absHours = Math.round(absMinutes / 60);
  if (absHours < 24) {
    return diffMs < 0 ? `${absHours}h ago` : `in ${absHours}h`;
  }
  const absDays = Math.round(absHours / 24);
  const dayUnit = absDays === 1 ? "day" : "days";
  return diffMs < 0 ? `${absDays} ${dayUnit} ago` : `in ${absDays} ${dayUnit}`;
}

/**
 * Computes consistent local-calendar-day streak rollover from stored UTC ISO timestamp.
 * Rollover happens at midnight in the user's local timezone.
 */
export function computeNextStreakOnLogin(
  storedStreak: number,
  lastActiveIso?: string | null,
  now: Date = new Date(),
): number {
  const safeStreak = Number.isFinite(storedStreak) && storedStreak > 0 ? Math.round(storedStreak) : 0;
  if (!lastActiveIso) return Math.max(1, safeStreak);
  const last = new Date(lastActiveIso);
  if (Number.isNaN(last.getTime())) return Math.max(1, safeStreak);

  const localToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const localLast = new Date(last.getFullYear(), last.getMonth(), last.getDate());
  const diffDays = Math.round((localToday.getTime() - localLast.getTime()) / (24 * 60 * 60 * 1000));

  if (diffDays <= 0) {
    return safeStreak > 0 ? safeStreak : 1;
  }
  if (diffDays === 1) {
    return safeStreak + 1;
  }
  return 1;
}

