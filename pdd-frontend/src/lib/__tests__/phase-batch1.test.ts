import test from "node:test";
import assert from "node:assert/strict";

import {
  computeAssessmentRetakeXpDelta,
  computeCourseCompletionDelta,
  normalizeCourseLedgerRef,
} from "../xp-rules.ts";
import {
  evaluatePortfolioAccess,
  loadPublicPortfolioLocal,
  savePublicPortfolioLocal,
  type PublicPortfolioRecord,
} from "../public-portfolio.ts";
import {
  buildResourceInsertPayload,
  hydrateDBResourceRow,
} from "../resource-persistence.ts";

test("computeAssessmentRetakeXpDelta awards base XP once and positive delta only on higher retake", () => {
  // Attempt 1: 50% of 800 = 400 XP
  const attempt1 = computeAssessmentRetakeXpDelta({
    assessmentId: "react-hooks-1",
    baseReward: 800,
    newScorePct: 50,
    existingBestScorePct: null,
    existingBestXpAwarded: 0,
    alreadyAwardedBaseRef: false,
  });
  assert.equal(attempt1.deltaXp, 400);
  assert.equal(attempt1.refId, "assessment:react-hooks-1");
  assert.equal(attempt1.newTotalForAssessment, 400);

  // Attempt 2: Lower score (25% -> 200 XP) awards 0
  const attemptLower = computeAssessmentRetakeXpDelta({
    assessmentId: "react-hooks-1",
    baseReward: 800,
    newScorePct: 25,
    existingBestScorePct: 50,
    existingBestXpAwarded: 400,
    alreadyAwardedBaseRef: true,
  });
  assert.equal(attemptLower.deltaXp, 0);
  assert.equal(attemptLower.newTotalForAssessment, 400);

  // Attempt 3: Equal score (50% -> 400 XP) awards 0
  const attemptEqual = computeAssessmentRetakeXpDelta({
    assessmentId: "react-hooks-1",
    baseReward: 800,
    newScorePct: 50,
    existingBestScorePct: 50,
    existingBestXpAwarded: 400,
    alreadyAwardedBaseRef: true,
  });
  assert.equal(attemptEqual.deltaXp, 0);

  // Attempt 4: Higher score (75% -> 600 XP) awards +200 delta only
  const attemptHigher = computeAssessmentRetakeXpDelta({
    assessmentId: "react-hooks-1",
    baseReward: 800,
    newScorePct: 75,
    existingBestScorePct: 50,
    existingBestXpAwarded: 400,
    alreadyAwardedBaseRef: true,
  });
  assert.equal(attemptHigher.deltaXp, 200);
  assert.equal(attemptHigher.refId, "assessment:react-hooks-1:delta:400:600");
  assert.equal(attemptHigher.newTotalForAssessment, 600);

  // Duplicate retry at 75% after ledger updated awards 0
  const duplicateHigher = computeAssessmentRetakeXpDelta({
    assessmentId: "react-hooks-1",
    baseReward: 800,
    newScorePct: 75,
    existingBestScorePct: 75,
    existingBestXpAwarded: 600,
    alreadyAwardedBaseRef: true,
  });
  assert.equal(duplicateHigher.deltaXp, 0);
});

test("computeCourseCompletionDelta enforces single XP award per course with deterministic ref_id", () => {
  const ref = normalizeCourseLedgerRef("React Architecture & Hooks 101!");
  assert.equal(ref, "course:react-architecture-hooks-101");

  const first = computeCourseCompletionDelta(false, "React Architecture & Hooks 101!", 100);
  assert.equal(first.deltaXp, 100);
  assert.equal(first.refId, "course:react-architecture-hooks-101");

  const repeat = computeCourseCompletionDelta(true, "React Architecture & Hooks 101!", 100);
  assert.equal(repeat.deltaXp, 0);
  assert.equal(repeat.refId, "course:react-architecture-hooks-101");
});

test("public portfolio access enforces visibility, owner preview, and strips email", () => {
  const storage = new Map<string, string>();
  (globalThis as any).window = {
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
      removeItem: (k: string) => void storage.delete(k),
    },
  };

  try {
    const baseRecord: PublicPortfolioRecord & { email?: string } = {
      username: "tejaswi",
      user_id: "user-123",
      visibility: "public",
      name: "Tejaswi Reddy",
      headline: "Frontend Engineer",
      open_to_opportunities: true,
      skills: [{ name: "React", category: "Frontend", proficiency: 3 }],
      projects: [],
      badges: [],
      show_scores: false,
      xp: 1200,
      streak: 5,
      courses_completed: 2,
      assessments_passed: 3,
      career_fit_score: 88,
      email: "private@example.com",
    };

    savePublicPortfolioLocal(baseRecord);
    const loaded = loadPublicPortfolioLocal("tejaswi");
    assert.ok(loaded);
    assert.equal("email" in (loaded as any), false);

    // Anonymous viewer sees public profile with nulled score fields when show_scores is false
    const anonPublic = evaluatePortfolioAccess(loaded, null);
    assert.equal(anonPublic.status, "visible");
    if (anonPublic.status === "visible") {
      assert.equal(anonPublic.isOwner, false);
      assert.equal(anonPublic.portfolio.career_fit_score, null);
      assert.equal(anonPublic.portfolio.assessments_passed, null);
    }

    // Client never relies on score columns when show_scores is false (even for owner)
    const ownerHiddenScores = evaluatePortfolioAccess(loaded, "user-123");
    assert.equal(ownerHiddenScores.status, "visible");
    if (ownerHiddenScores.status === "visible") {
      assert.equal(ownerHiddenScores.isOwner, true);
      assert.equal(ownerHiddenScores.portfolio.career_fit_score, null);
      assert.equal(ownerHiddenScores.portfolio.assessments_passed, null);
    }

    // When show_scores is enabled, scores are preserved cleanly
    const withScores = evaluatePortfolioAccess({ ...baseRecord, show_scores: true }, null);
    assert.equal(withScores.status, "visible");
    if (withScores.status === "visible") {
      assert.equal(withScores.portfolio.career_fit_score, 88);
      assert.equal(withScores.portfolio.assessments_passed, 3);
    }

    // Private and connections block anonymous / non-owner viewers
    assert.equal(
      evaluatePortfolioAccess({ ...loaded!, visibility: "private" }, null).status,
      "private",
    );
    assert.equal(
      evaluatePortfolioAccess({ ...loaded!, visibility: "connections" }, "other-user").status,
      "private",
    );
    assert.equal(
      evaluatePortfolioAccess({ ...loaded!, visibility: "private" }, "user-123").status,
      "visible",
    );
    assert.equal(evaluatePortfolioAccess(null, null).status, "not_found");
  } finally {
    delete (globalThis as any).window;
  }
});

test("link-only resource uploads build non-undefined payload and hydrate url on reload", () => {
  const payload = buildResourceInsertPayload(
    {
      id: "uploaded_1",
      title: "React Official Docs",
      subject: "Frontend",
      level: "Intermediate",
      type: "Notes",
      description: "Comprehensive interactive guide for React hooks and state.",
      url: "https://react.dev/learn",
      rating: 5,
      downloads: 1,
      trending: true,
      author: "Tejaswi",
    },
    { authorName: "Tejaswi", courseTitle: "Frontend Core", userId: "u-1" },
  );

  assert.equal(payload.url, "https://react.dev/learn");
  assert.equal(payload.file_content, "https://react.dev/learn");
  assert.equal(payload.description, "Comprehensive interactive guide for React hooks and state.");

  const hydratedFromNewSchema = hydrateDBResourceRow(payload);
  assert.equal(hydratedFromNewSchema.url, "https://react.dev/learn");
  assert.equal(
    hydratedFromNewSchema.description,
    "Comprehensive interactive guide for React hooks and state.",
  );

  // Pre-migration row without `url` column still recovers link from `file_content`
  const { url: _dropped, ...preMigrationRow } = payload;
  const hydratedLegacy = hydrateDBResourceRow(preMigrationRow);
  assert.equal(hydratedLegacy.url, "https://react.dev/learn");
});
