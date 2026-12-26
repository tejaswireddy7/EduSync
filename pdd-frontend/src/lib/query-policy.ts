/**
 * Pure TanStack Query background-refresh policy helpers (framework-agnostic):
 * - Visibility-aware (pauses when tab hidden or navigator.onLine === false)
 * - Mid-task-aware (pauses during active quiz, non-empty chat composer draft, or open dialogs)
 * - Jittered intervals & exponential backoff retries
 */

const activePauseFlags = new Set<string>();
const pauseListeners = new Set<() => void>();

export function setBackgroundPauseFlag(key: string, active: boolean): void {
  const prevHas = activePauseFlags.has(key);
  if (active === prevHas) return;
  if (active) {
    activePauseFlags.add(key);
  } else {
    activePauseFlags.delete(key);
  }
  pauseListeners.forEach((cb) => cb());
}

export function clearAllBackgroundPauseFlags(): void {
  activePauseFlags.clear();
  pauseListeners.forEach((cb) => cb());
}

export function subscribeBackgroundPause(cb: () => void): () => void {
  pauseListeners.add(cb);
  return () => pauseListeners.delete(cb);
}

export function isOpenDialogPresent(): boolean {
  if (typeof document === "undefined" || typeof document.querySelector !== "function") {
    return false;
  }
  return Boolean(
    document.querySelector(
      '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
    ),
  );
}

export function isBackgroundRefreshPaused(override?: {
  hidden?: boolean;
  offline?: boolean;
  openDialog?: boolean;
}): boolean {
  const isHidden =
    override?.hidden ??
    (typeof document !== "undefined" && document.visibilityState === "hidden");
  if (isHidden) return true;

  const isOffline =
    override?.offline ??
    (typeof navigator !== "undefined" && navigator.onLine === false);
  if (isOffline) return true;

  if (activePauseFlags.size > 0) return true;

  const hasDialog = override?.openDialog ?? isOpenDialogPresent();
  if (hasDialog) return true;

  return false;
}

export function withJitter(baseMs: number, rng: () => number = Math.random): number {
  const spread = Math.max(0, Math.round(baseMs * 0.15));
  return baseMs + Math.floor(rng() * (spread + 1));
}

export function computeBackoffDelay(
  attemptIndex: number,
  rng: () => number = Math.random,
): number {
  const exp = Math.min(60_000, 1000 * 2 ** Math.max(0, attemptIndex));
  return exp + Math.floor(rng() * 500);
}

export function getRefreshInterval(
  baseMs: number,
  opts?: { extraPaused?: boolean },
): number | false {
  if (opts?.extraPaused || isBackgroundRefreshPaused()) {
    return false;
  }
  return withJitter(baseMs);
}
