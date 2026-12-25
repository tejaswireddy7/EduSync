/**
 * Optional Haptics Utility (Web Vibration API)
 * Always gated behind the user's `hapticsEnabled` preference.
 */

export type HapticPattern = "tap" | "success" | "error" | "celebrate";

const PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 10,
  success: [12, 30, 18],
  error: [28, 45, 28],
  celebrate: [15, 30, 15, 30, 30],
};

export function isHapticsSupported(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

export function triggerHaptic(pattern: HapticPattern, enabled: boolean): void {
  if (!enabled || !isHapticsSupported()) return;
  try {
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // Ignore vibration errors in restricted browsers/iframes
  }
}
