/**
 * Deployment Version Checking & Safe Idle Auto-Reload Helpers (/version.json).
 */

declare const __APP_VERSION__: string | undefined;

export interface RemoteVersionManifest {
  version: string;
  gitSha?: string;
  builtAt?: string;
}

const RELOAD_GUARD_KEY = "edusync_version_reload_guard";
export const IDLE_RELOAD_THRESHOLD_MS = 2 * 60 * 1000;

export function getCurrentAppVersion(): string {
  try {
    if (typeof __APP_VERSION__ !== "undefined" && __APP_VERSION__) {
      return __APP_VERSION__;
    }
  } catch {}
  return "dev";
}

export function isUpdateAvailable(
  currentVersion: string,
  remoteVersion?: string | null,
): boolean {
  if (!remoteVersion || !currentVersion || currentVersion === "dev") return false;
  return remoteVersion !== currentVersion;
}

export function shouldAutoReloadForUpdate(input: {
  updateAvailable: boolean;
  hiddenOrIdleMs: number;
  busy: boolean;
  remoteVersion?: string | null;
  lastAttemptedVersion?: string | null;
}): boolean {
  if (!input.updateAvailable) return false;
  if (input.busy) return false;
  if (input.hiddenOrIdleMs < IDLE_RELOAD_THRESHOLD_MS) return false;
  if (input.remoteVersion && input.lastAttemptedVersion === input.remoteVersion) {
    return false;
  }
  return true;
}

export function getLastReloadedVersion(): string | null {
  if (typeof window === "undefined" || !window.sessionStorage) return null;
  try {
    return window.sessionStorage.getItem(RELOAD_GUARD_KEY);
  } catch {
    return null;
  }
}

export function markReloadedForVersion(remoteVersion: string): void {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(RELOAD_GUARD_KEY, remoteVersion);
  } catch {}
}
