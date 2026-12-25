import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildNotificationsFromState } from "../notifications-store.ts";

describe("Phase 3: Notifications Store & Badge Sync", () => {
  it("groups unread notifications into Today and Earlier with deep links and clears unread on read", () => {
    const readIds = new Set<string>();
    const list = buildNotificationsFromState({
      userId: "u1",
      streak: 3,
      coursesCompleted: 1,
      openAssessmentsCount: 2,
      unreadMessagesCount: 1,
      focusDomain: "Frontend",
      readIds,
    });

    assert.ok(list.some((n) => n.group === "Today" && n.route === "/assessments"));
    assert.ok(list.some((n) => n.group === "Today" && n.route === "/chat"));
    assert.ok(list.some((n) => n.group === "Earlier" && n.route === "/resources"));
    assert.equal(list.filter((n) => !n.read).length, 5);

    // Mark all read -> unread count drops to 0
    list.forEach((n) => readIds.add(n.id));
    const afterRead = buildNotificationsFromState({
      userId: "u1",
      streak: 3,
      coursesCompleted: 1,
      openAssessmentsCount: 2,
      unreadMessagesCount: 1,
      focusDomain: "Frontend",
      readIds,
    });
    assert.equal(afterRead.filter((n) => !n.read).length, 0);
  });

  it("pluralizes 1 day streak and 1 open assessment cleanly", () => {
    const list = buildNotificationsFromState({
      userId: "u2",
      streak: 1,
      coursesCompleted: 1,
      openAssessmentsCount: 1,
      unreadMessagesCount: 1,
      readIds: new Set(),
    });
    const streakNotif = list.find((n) => n.id.startsWith("n_streak_"))!;
    const assNotif = list.find((n) => n.id.startsWith("n_open_ass_"))!;
    assert.match(streakNotif.body, /1 day streak/);
    assert.match(assNotif.body, /1 assessment /);
  });
});
