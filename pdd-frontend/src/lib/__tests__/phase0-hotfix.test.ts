import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  clampXp,
  computeLatePenalty,
  parseDeadlineWithYear,
  preserveProgressOnAuthTransition,
} from "../xp-rules.ts";

describe("Phase 0: XP Clamping", () => {
  it("never returns negative XP or NaN", () => {
    assert.equal(clampXp(-500), 0);
    assert.equal(clampXp(NaN), 0);
    assert.equal(clampXp(undefined), 0);
    assert.equal(clampXp(800.4), 800);
  });
});

describe("Phase 0: Overdue Penalty Grace Period, Cap & Idempotency", () => {
  it("applies 0 penalty within 48-hour grace period", () => {
    const dueDate = new Date("2026-10-01T12:00:00Z");
    const now = new Date("2026-10-03T11:59:00Z"); // 47h 59m late
    const res = computeLatePenalty({
      baseReward: 800,
      dueDate,
      now,
      currentXp: 1000,
    });
    assert.equal(res.withinGracePeriod, true);
    assert.equal(res.deductedXp, 0);
    assert.equal(res.nextTotalXp, 1000);
  });

  it("caps penalty at 50% of the assessment XP reward regardless of days overdue", () => {
    const dueDate = new Date("2025-01-01T12:00:00Z");
    const now = new Date("2026-10-01T12:00:00Z"); // >600 days late
    const res = computeLatePenalty({
      baseReward: 800,
      dueDate,
      now,
      currentXp: 2500,
    });
    assert.equal(res.withinGracePeriod, false);
    assert.equal(res.deductedXp, 400); // 50% of 800
    assert.equal(res.nextTotalXp, 2100);
  });

  it("is idempotent across repeated checks/polls in the same day", () => {
    const dueDate = new Date("2026-10-01T12:00:00Z");
    const firstCheck = new Date("2026-10-04T12:00:00Z"); // 1 day past grace -> 10% = 80 XP
    const r1 = computeLatePenalty({
      baseReward: 800,
      dueDate,
      now: firstCheck,
      currentXp: 1000,
    });
    assert.equal(r1.deductedXp, 80);
    assert.equal(r1.nextTotalXp, 920);

    // Simulate repeated poll 5 seconds later on same day
    const r2 = computeLatePenalty({
      baseReward: 800,
      dueDate,
      now: new Date(firstCheck.getTime() + 5000),
      lastPenalizedAt: new Date(r1.nextLastPenalizedAt!),
      currentXp: r1.nextTotalXp,
    });
    assert.equal(r2.deductedXp, 0);
    assert.equal(r2.nextTotalXp, 920);
  });

  it("clamps total XP at 0 when user has less XP than penalty", () => {
    const dueDate = new Date("2026-09-01T12:00:00Z");
    const now = new Date("2026-10-01T12:00:00Z");
    const res = computeLatePenalty({
      baseReward: 800,
      dueDate,
      now,
      currentXp: 150,
    });
    assert.equal(res.deductedXp, 150);
    assert.equal(res.nextTotalXp, 0);
  });
});

describe("Phase 0: Hydration & Auth Race Preservation", () => {
  it("never overwrites known XP, streak, or Career Fit with zeros on token refresh", () => {
    const existing = {
      id: "user-1",
      name: "Teju",
      email: "teju@edusync.ai",
      registeredAt: 1700000000000,
      streak: 5,
      coursesCompleted: 2,
      careerFitScore: 48,
      xp: 800,
    };
    const next = preserveProgressOnAuthTransition(
      existing,
      { id: "user-1", name: "Teju", email: "teju@edusync.ai" },
      { streak: 0, coursesCompleted: 0, careerFitScore: 0, xp: 0 },
    );
    assert.equal(next.xp, 800);
    assert.equal(next.streak, 5);
    assert.equal(next.coursesCompleted, 2);
    assert.equal(next.careerFitScore, 48);
  });

  it("hydrates cached profile values on cold reload when incoming fields are absent", () => {
    const next = preserveProgressOnAuthTransition(
      null,
      { id: "user-2", name: "Sam", email: "sam@edusync.ai" },
      undefined,
      { xp: 1200, streak: 3, courses_completed: 1, career_fit_score: 64 },
    );
    assert.equal(next.xp, 1200);
    assert.equal(next.streak, 3);
    assert.equal(next.coursesCompleted, 1);
    assert.equal(next.careerFitScore, 64);
  });
});

describe("Phase 0: Date Parsing With Years", () => {
  it("preserves explicit ISO and 4-digit year dates accurately", () => {
    const iso = parseDeadlineWithYear("2027-02-15T18:30:00Z");
    assert.ok(iso);
    assert.equal(iso.getUTCFullYear(), 2027);

    const formatted = parseDeadlineWithYear("Oct 12, 2028 11:30 PM");
    assert.ok(formatted);
    assert.equal(formatted.getFullYear(), 2028);
  });

  it("uses reference year cleanly when year is omitted instead of hardcoding 2026", () => {
    const ref = new Date(2028, 8, 1);
    const parsed = parseDeadlineWithYear("Mon Oct 12 · 11:59 PM", ref);
    assert.ok(parsed);
    assert.equal(parsed.getFullYear(), 2028);
    assert.equal(parsed.getMonth(), 9);
    assert.equal(parsed.getDate(), 12);
  });
});
