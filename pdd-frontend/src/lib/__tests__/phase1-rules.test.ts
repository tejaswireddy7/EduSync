import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildRelativeDueDateIso,
  computeCareerFitScore,
  computeScaledAssessmentXp,
  recomputeUserXpFromRecords,
} from "../xp-rules.ts";
import {
  computeNextStreakOnLogin,
  computeSafePercentage,
  formatCompactNumber,
  formatDateWithYear,
  pluralize,
} from "../formatters.ts";

describe("Phase 1: Score-Scaled XP & Relative Due Dates", () => {
  it("scales assessment XP by score percentage with a 10% participation floor", () => {
    assert.equal(computeScaledAssessmentXp(800, 100), 800);
    assert.equal(computeScaledAssessmentXp(800, 75), 600);
    assert.equal(computeScaledAssessmentXp(800, 0), 80); // 10% minimum floor
  });

  it("assigns relative due dates +7, +14, +21 days from anchor so new students never start overdue", () => {
    const anchor = new Date("2026-11-01T10:00:00Z");
    const d1 = new Date(buildRelativeDueDateIso(anchor, 1));
    const d2 = new Date(buildRelativeDueDateIso(anchor, 2));
    const d3 = new Date(buildRelativeDueDateIso(anchor, 3));
    assert.equal(Math.round((d1.getTime() - anchor.getTime()) / 86400000), 7);
    assert.equal(Math.round((d2.getTime() - anchor.getTime()) / 86400000), 14);
    assert.equal(Math.round((d3.getTime() - anchor.getTime()) / 86400000), 21);
  });
});

describe("Phase 1: Weighted Career Fit Score", () => {
  it("reports Not enough data when zero graded assessments exist", () => {
    const res = computeCareerFitScore({ gradedAssessments: [], targetDomain: "Frontend" });
    assert.equal(res.hasEnoughData, false);
    assert.equal(res.score, null);
    assert.equal(res.topSkills.length, 0);
  });

  it("computes skill-weighted average using best score per skill", () => {
    const res = computeCareerFitScore({
      targetDomain: "Frontend",
      gradedAssessments: [
        { subject: "React", skills: ["React"], scorePct: 60 },
        { subject: "React", skills: ["React"], scorePct: 90 }, // best = 90 (weight 1.5)
        { subject: "CSS", skills: ["CSS"], scorePct: 70 }, // weight 1.1
      ],
    });
    assert.equal(res.hasEnoughData, true);
    assert.equal(res.score, Math.round((90 * 1.5 + 70 * 1.1) / (1.5 + 1.1)));
    assert.equal(res.topSkills[0].skill, "React");
  });
});

describe("Phase 1: Formatters, Percentages, Streak Rollover & XP Recovery", () => {
  it("pluralizes and compacts numbers consistently", () => {
    assert.equal(pluralize(1, "day streak", "days streak"), "1 day streak");
    assert.equal(pluralize(3, "assessment"), "3 assessments");
    assert.equal(formatCompactNumber(1250), "1.3k");
    assert.equal(formatCompactNumber(0), "0");
    assert.equal(computeSafePercentage(3, 0), 0);
    assert.equal(computeSafePercentage(NaN, 10), 0);
    assert.match(formatDateWithYear("2026-10-12T12:00:00Z"), /2026/);
  });

  it("rolls streak over cleanly by local calendar day", () => {
    const day2 = new Date(2026, 9, 12, 9, 0, 0);
    const sameDayIso = new Date(2026, 9, 12, 1, 0, 0).toISOString();
    const prevDayIso = new Date(2026, 9, 11, 22, 0, 0).toISOString();
    const missedDayIso = new Date(2026, 9, 9, 15, 0, 0).toISOString();

    assert.equal(computeNextStreakOnLogin(4, sameDayIso, day2), 4);
    assert.equal(computeNextStreakOnLogin(4, prevDayIso, day2), 5);
    assert.equal(computeNextStreakOnLogin(4, missedDayIso, day2), 1);
  });

  it("computes XP recovery diff accurately", () => {
    const diff = recomputeUserXpFromRecords({
      storedXp: 0,
      signupBonusXp: 100,
      submissions: [{ baseReward: 800, scorePct: 100 }],
      coursesCompletedCount: 1,
    });
    assert.equal(diff.expectedXp, 1000);
    assert.equal(diff.difference, 1000);
  });
});

