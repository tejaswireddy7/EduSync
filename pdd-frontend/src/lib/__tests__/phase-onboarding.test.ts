import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildPersonalizedLearningPlan,
  CATALOG_COURSES,
  DEFAULT_ONBOARDING_ANSWERS,
  exportPlanToIcs,
  pickNextAdaptiveQuestion,
  scorePlacementAnswers,
  validatePlanCoursesInCatalog,
} from "../onboarding-engine.ts";
import type { OnboardingAnswers, TargetRoleName } from "../onboarding-engine.ts";
import {
  deleteAllOnboardingDataLocal,
  loadLearningPlanLocal,
  loadOnboardingDraft,
  saveLearningPlanLocal,
  saveOnboardingDraft,
  trackOnboardingEvent,
} from "../onboarding-storage.ts";

describe("Personalisation Engine: Catalog Integrity, Prerequisites & Gaps", () => {
  it("never recommends a course ID missing from CATALOG_COURSES across every role", () => {
    const roles: TargetRoleName[] = [
      "Frontend Developer",
      "Backend Developer",
      "Full-Stack Developer",
      "Data Analyst",
      "ML/AI Engineer",
      "Mobile Developer",
      "UI/UX Designer",
      "DevOps",
      "Not sure yet",
      "Other",
    ];

    for (const targetRole of roles) {
      const plan = buildPersonalizedLearningPlan({
        ...DEFAULT_ONBOARDING_ANSWERS,
        goalReason: "first_job",
        targetRole,
        otherRoleText: targetRole === "Other" ? "Cloud Architect" : "",
        undecidedInterestCue: "apis server database",
      });
      assert.equal(
        validatePlanCoursesInCatalog(plan, CATALOG_COURSES),
        true,
        `Plan for ${targetRole} contained invalid catalog course ID`,
      );
      assert.ok(plan.items.length > 0, `Expected non-empty plan for ${targetRole}`);
      assert.ok(
        plan.items.every((item) => item.reason.length > 10),
        `Expected human-readable reason for every item in ${targetRole}`,
      );
    }
  });

  it("orders recommended courses strictly after their unmastered prerequisites", () => {
    const plan = buildPersonalizedLearningPlan({
      ...DEFAULT_ONBOARDING_ANSWERS,
      goalReason: "first_job",
      targetRole: "Frontend Developer",
      interests: ["Websites", "AI tools"],
      skillLevels: {
        html: { skillId: "html", level: 0, source: "self" },
        css_layout: { skillId: "css_layout", level: 0, source: "self" },
        javascript: { skillId: "javascript", level: 0, source: "self" },
        react: { skillId: "react", level: 0, source: "self" },
        nextjs: { skillId: "nextjs", level: 0, source: "self" },
      },
    });

    const catalogMap = new Map(CATALOG_COURSES.map((c) => [c.id, c]));
    const indexById = new Map(plan.items.map((item, idx) => [item.courseId, idx]));

    for (const item of plan.items) {
      const meta = catalogMap.get(item.courseId)!;
      for (const preId of meta.prerequisites) {
        if (indexById.has(preId)) {
          assert.ok(
            indexById.get(preId)! < indexById.get(item.courseId)!,
            `Prerequisite ${preId} must precede ${item.courseId}`,
          );
        }
      }
    }
  });

  it("skips intro courses for mastered skills and offers test-out verification", () => {
    const plan = buildPersonalizedLearningPlan({
      ...DEFAULT_ONBOARDING_ANSWERS,
      goalReason: "level_up",
      targetRole: "Frontend Developer",
      skillLevels: {
        html: { skillId: "html", level: 3, source: "self" },
        css_layout: { skillId: "css_layout", level: 3, source: "self" },
        testing_a11y: { skillId: "testing_a11y", level: 3, source: "self" },
        javascript: { skillId: "javascript", level: 1, source: "self" },
        react: { skillId: "react", level: 0, source: "self" },
      },
    });

    assert.equal(
      plan.items.some((i) => i.courseId === "fe-html-css-grid"),
      false,
      "Should drop mastered HTML/CSS course",
    );
    assert.ok(plan.testOutCandidates.length > 0, "Should surface test-out option");
  });

  it("fits real durations into weekly hours and reports deadline mismatches honestly", () => {
    const tightPlan = buildPersonalizedLearningPlan({
      ...DEFAULT_ONBOARDING_ANSWERS,
      goalReason: "first_job",
      targetRole: "ML/AI Engineer",
      deadline: "3_months",
      hoursPerWeek: 2,
      skillLevels: {
        python: { skillId: "python", level: 0, source: "self" },
        pytorch_dl: { skillId: "pytorch_dl", level: 0, source: "self" },
      },
    });

    assert.equal(tightPlan.deadlineFits, false);
    assert.ok(
      tightPlan.recommendedHoursToFit !== null && tightPlan.recommendedHoursToFit > 2,
    );
    assert.match(tightPlan.deadlineMessage, /At 2 hrs\/week this takes about/);
  });

  it("handles an empty catalog honestly without fabricating courses", () => {
    const emptyPlan = buildPersonalizedLearningPlan(
      {
        ...DEFAULT_ONBOARDING_ANSWERS,
        goalReason: "first_job",
        targetRole: "UI/UX Designer",
      },
      [],
    );

    assert.equal(emptyPlan.items.length, 0);
    assert.equal(emptyPlan.loggedGapRole, "UI/UX Designer");
    assert.ok(emptyPlan.catalogGapNotice && emptyPlan.catalogGapNotice.length > 10);
    assert.ok(emptyPlan.curatedGapResources.length > 0);
  });

  it("supports minimal skip path and produces valid ICS events", () => {
    const minimal: OnboardingAnswers = {
      ...DEFAULT_ONBOARDING_ANSWERS,
      goalReason: "curious",
      targetRole: "Backend Developer",
      interests: [],
      blockers: [],
      builtBefore: [],
      skillLevels: {},
    };
    const plan = buildPersonalizedLearningPlan(minimal);
    assert.ok(plan.items.length > 0);
    const ics = exportPlanToIcs(plan, new Date("2026-01-05T10:00:00Z"));
    assert.match(ics, /BEGIN:VCALENDAR/);
    assert.match(ics, /BEGIN:VEVENT/);
  });
});

describe("Adaptive Placement Check & Draft Resume Storage", () => {
  it("picks adaptive placement questions by difficulty and scores 'I don't know' cleanly", () => {
    const q1 = pickNextAdaptiveQuestion([], 2, "Frontend");
    assert.ok(q1);
    const scored = scorePlacementAnswers([
      {
        questionId: "plc-css-grid",
        skillId: "css_layout",
        difficulty: 2,
        selectedOption: 0,
        correct: true,
      },
      {
        questionId: "plc-react-vdom",
        skillId: "react",
        difficulty: 2,
        selectedOption: -1,
        correct: false,
      },
    ]);

    assert.equal(scored.skillOverrides.css_layout.level, 2);
    assert.equal(scored.skillOverrides.css_layout.source, "placement");
    assert.equal(scored.skillOverrides.react.level, 0);
    assert.match(scored.summary, /solid on CSS Layout/i);
  });

  it("resumes draft after simulated refresh and deletes survey data cleanly", () => {
    const origWindow = (globalThis as any).window;
    const localMap = new Map<string, string>();
    try {
      (globalThis as any).window = {
        localStorage: {
          getItem: (k: string) => localMap.get(k) ?? null,
          setItem: (k: string, v: string) => void localMap.set(k, v),
          removeItem: (k: string) => void localMap.delete(k),
        },
      };

      const uid = "user-123";
      const draft: OnboardingAnswers = {
        ...DEFAULT_ONBOARDING_ANSWERS,
        currentStepIndex: 5,
        goalReason: "switch_careers",
        targetRole: "Backend Developer",
        hoursPerWeek: 8,
      };

      saveOnboardingDraft(uid, draft);
      trackOnboardingEvent(uid, {
        type: "step_completed",
        stepIndex: 5,
        stepId: "blockers",
      });

      const restored = loadOnboardingDraft(uid);
      assert.equal(restored.currentStepIndex, 5);
      assert.equal(restored.targetRole, "Backend Developer");
      assert.equal(restored.hoursPerWeek, 8);

      const plan = buildPersonalizedLearningPlan(restored);
      saveLearningPlanLocal(uid, { ...plan, status: "active" });
      assert.ok(loadLearningPlanLocal(uid));

      deleteAllOnboardingDataLocal(uid, "test@example.com");
      assert.equal(loadOnboardingDraft(uid).currentStepIndex, 0);
      assert.equal(loadLearningPlanLocal(uid), null);
    } finally {
      (globalThis as any).window = origWindow;
    }
  });
});
