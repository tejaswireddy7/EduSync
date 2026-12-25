import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildQuizTopicBreakdown,
  computeAttemptDelta,
  filterRecordsByDateRange,
} from "../analytics-helpers.ts";

describe("Phase 2: Topic Rubric Breakdown & Filtering", () => {
  it("groups quiz questions by topic tags and computes safe percentages", () => {
    const questions = [
      { question: "Q1", options: ["A", "B"], correctAnswer: 0, topic: "Hooks" },
      { question: "Q2", options: ["A", "B"], correctAnswer: 1, topic: "Hooks" },
      { question: "Q3", options: ["A", "B"], correctAnswer: 0, topic: "Routing" },
    ];
    const rows = buildQuizTopicBreakdown(questions, { 0: 0, 1: 0, 2: 0 }, "Frontend");
    assert.equal(rows.length, 2);
    const hooks = rows.find((r) => r.topic === "Hooks")!;
    const routing = rows.find((r) => r.topic === "Routing")!;
    assert.equal(hooks.pct, 50);
    assert.equal(routing.pct, 100);
  });

  it("filters dataset consistently by 7d / 30d / all ranges", () => {
    const now = new Date("2026-10-20T12:00:00Z");
    const items = [
      { id: "1", created_at: "2026-10-18T12:00:00Z" },
      { id: "2", created_at: "2026-10-01T12:00:00Z" },
      { id: "3", created_at: "2026-08-01T12:00:00Z" },
    ];
    assert.equal(filterRecordsByDateRange(items, "7d", now).length, 1);
    assert.equal(filterRecordsByDateRange(items, "30d", now).length, 2);
    assert.equal(filterRecordsByDateRange(items, "all", now).length, 3);
  });

  it("hides attempt delta when only one attempt exists and computes delta when multiple exist", () => {
    assert.equal(
      computeAttemptDelta([{ attempt_number: 1, score: 4, max_score: 6 }], 1),
      null,
    );
    const delta = computeAttemptDelta(
      [
        { attempt_number: 1, score: 3, max_score: 6 },
        { attempt_number: 2, score: 5, max_score: 6 },
      ],
      2,
    );
    assert.ok(delta);
    assert.equal(delta.prevAttemptNumber, 1);
    assert.equal(delta.deltaPct, 83 - 50);
  });
});
