import test from "node:test";
import assert from "node:assert/strict";

import {
  clearAllBackgroundPauseFlags,
  computeBackoffDelay,
  getRefreshInterval,
  isBackgroundRefreshPaused,
  setBackgroundPauseFlag,
  withJitter,
} from "../query-policy.ts";
import {
  IDLE_RELOAD_THRESHOLD_MS,
  isUpdateAvailable,
  shouldAutoReloadForUpdate,
} from "../app-version.ts";

test("query-policy applies bounded jitter and exponential backoff", () => {
  assert.equal(withJitter(60_000, () => 0), 60_000);
  assert.equal(withJitter(60_000, () => 0.9999), 69_000);

  const a0 = computeBackoffDelay(0, () => 0);
  const a1 = computeBackoffDelay(1, () => 0);
  const a2 = computeBackoffDelay(2, () => 0);
  const a10 = computeBackoffDelay(10, () => 0);
  assert.equal(a0, 1000);
  assert.equal(a1, 2000);
  assert.equal(a2, 4000);
  assert.equal(a10, 60_000);
});

test("query-policy pauses refresh when hidden, offline, or mid-task (quiz / draft / dialog)", () => {
  clearAllBackgroundPauseFlags();
  assert.equal(
    isBackgroundRefreshPaused({ hidden: false, offline: false, openDialog: false }),
    false,
  );
  assert.equal(
    isBackgroundRefreshPaused({ hidden: true, offline: false, openDialog: false }),
    true,
  );
  assert.equal(
    isBackgroundRefreshPaused({ hidden: false, offline: true, openDialog: false }),
    true,
  );
  assert.equal(
    isBackgroundRefreshPaused({ hidden: false, offline: false, openDialog: true }),
    true,
  );

  setBackgroundPauseFlag("active-quiz", true);
  assert.equal(isBackgroundRefreshPaused({ hidden: false, offline: false, openDialog: false }), true);
  assert.equal(getRefreshInterval(60_000), false);

  setBackgroundPauseFlag("active-quiz", false);
  setBackgroundPauseFlag("chat-composer-draft", true);
  assert.equal(getRefreshInterval(15_000), false);

  setBackgroundPauseFlag("chat-composer-draft", false);
  const interval = getRefreshInterval(15_000);
  assert.ok(typeof interval === "number" && interval >= 15_000);
});

test("app-version detects updates and enforces safe idle/non-busy auto-reload guard", () => {
  assert.equal(isUpdateAvailable("dev", "abc123"), false);
  assert.equal(isUpdateAvailable("abc-100", "abc-100"), false);
  assert.equal(isUpdateAvailable("abc-100", "def-200"), true);

  // Blocked while user is busy or under 2 minutes idle/hidden
  assert.equal(
    shouldAutoReloadForUpdate({
      updateAvailable: true,
      hiddenOrIdleMs: IDLE_RELOAD_THRESHOLD_MS + 5000,
      busy: true,
      remoteVersion: "def-200",
      lastAttemptedVersion: null,
    }),
    false,
  );
  assert.equal(
    shouldAutoReloadForUpdate({
      updateAvailable: true,
      hiddenOrIdleMs: IDLE_RELOAD_THRESHOLD_MS - 1,
      busy: false,
      remoteVersion: "def-200",
      lastAttemptedVersion: null,
    }),
    false,
  );

  // Blocked if already reloaded for this version (loop guard)
  assert.equal(
    shouldAutoReloadForUpdate({
      updateAvailable: true,
      hiddenOrIdleMs: IDLE_RELOAD_THRESHOLD_MS + 5000,
      busy: false,
      remoteVersion: "def-200",
      lastAttemptedVersion: "def-200",
    }),
    false,
  );

  // Allowed when idle/hidden >= 2m, not busy, and new version
  assert.equal(
    shouldAutoReloadForUpdate({
      updateAvailable: true,
      hiddenOrIdleMs: IDLE_RELOAD_THRESHOLD_MS,
      busy: false,
      remoteVersion: "def-200",
      lastAttemptedVersion: null,
    }),
    true,
  );
});
