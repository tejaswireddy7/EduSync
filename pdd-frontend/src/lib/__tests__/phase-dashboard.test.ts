import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeCareerReadiness,
  computeOfflineCacheStats,
  DEFAULT_DASHBOARD_LAYOUT,
  formatDeadlineDateParts,
  loadDashboardLayout,
  pickDashboardUpNext,
  prepareDashboardCourses,
  prepareDashboardDeadlines,
  saveDashboardLayout,
} from "../dashboard-helpers.ts";
import {
  attemptGuardedReload,
  CHUNK_RELOAD_GUARD_KEY,
  ChunkUpdateRequiredError,
  lazyWithRetry,
  RequestTimeoutError,
  withTimeoutAndAbort,
} from "../route-resilience.ts";

describe("Dashboard Deadlines Formatting & Sorting", () => {
  it("formats weekday, day, month, year tooltip and relative labels cleanly", () => {
    const now = new Date("2026-12-23T12:00:00Z").getTime();

    const future = formatDeadlineDateParts("2026-12-26T18:00:00Z", now);
    assert.equal(future.weekday, "SAT");
    assert.equal(future.day, "26");
    assert.equal(future.month, "DEC");
    assert.match(future.fullDateWithYear, /2026/);
    assert.equal(future.relativeLabel, "in 3 days");
    assert.equal(future.isOverdue, false);

    const overdue = formatDeadlineDateParts("2026-12-21T18:00:00Z", now);
    assert.equal(overdue.isOverdue, true);
    assert.equal(overdue.relativeLabel, "2 days overdue");
  });

  it("filters out submitted assessments, caps at 4, and matches real fields", () => {
    const now = new Date("2026-12-23T12:00:00Z").getTime();
    const list = prepareDashboardDeadlines(
      [
        { id: "1", title: "Done Quiz", status: "submitted", due_date: "2026-12-24T10:00:00Z" },
        { id: "2", title: "Later Quiz", status: "open", due_date: "2026-12-30T10:00:00Z", estimatedMinutes: 25 },
        { id: "3", title: "Catchup Lab", status: "open", due_date: "2026-12-21T10:00:00Z", xp_reward: 600 },
        { id: "4", title: "Mid Quiz", status: "in-progress", due_date: "2026-12-25T10:00:00Z", questions: [{}, {}, {}] },
        { id: "5", title: "Fourth Quiz", status: "open", due_date: "2026-12-27T10:00:00Z" },
        { id: "6", title: "Fifth Quiz", status: "open", due_date: "2026-12-29T10:00:00Z" },
      ],
      now,
      4,
    );

    assert.equal(list.length, 4);
    assert.equal(list[0].id, "3");
    assert.equal(list[0].isOverdue, true);
    assert.equal(list[0].xpReward, 600);
    assert.equal(list[1].timeLimitLabel, "6 min");
  });
});

describe("Career Readiness Calculation (Honest Data Gate)", () => {
  it("reports Not enough data yet when fewer than 2 skills are rated and 0 assessments passed", () => {
    const res = computeCareerReadiness({
      targetRole: "Frontend Developer",
      userSkillLevels: { html: 1 },
      careerFitScore: null,
      assessmentsPassed: 0,
    });

    assert.equal(res.hasEnoughData, false);
    assert.equal(res.readinessPct, null);
    assert.deepEqual(res.alternativeRoles, []);
    assert.equal(res.nextBestStep.label, "Take skill check");
  });

  it("computes real weighted readiness and alternative role matches when >= 2 skills exist", () => {
    const res = computeCareerReadiness({
      targetRole: "Frontend Developer",
      userSkillLevels: {
        html: 3,
        css_layout: 3,
        javascript: 2,
        react: 1,
      },
      careerFitScore: 72,
      assessmentsPassed: 2,
      nextCourseTitle: "Intro to React & Component States",
    });

    assert.equal(res.hasEnoughData, true);
    assert.ok(typeof res.readinessPct === "number" && res.readinessPct > 0);
    assert.ok(res.skillsNeeded.length > 0);
    assert.ok(res.alternativeRoles.length > 0 && res.alternativeRoles.length <= 3);
    assert.match(res.formulaExplanation, /weighted overlap/i);
  });
});

describe("Up Next, Read-Only Courses & Section Layout Customization", () => {
  it("prioritizes active plan session -> in-progress course -> nearest assessment -> empty", () => {
    const empty = pickDashboardUpNext({});
    assert.equal(empty.kind, "empty");

    const fromCourse = pickDashboardUpNext({
      topInProgressCourse: {
        title: "HTML5, CSS3, & Modern Grid",
        subject: "Web Basics",
        domain: "Frontend",
        progress: 45,
        time: "5 hrs",
        difficulty: "Beginner",
        lessonCount: 4,
        completedLessons: 2,
        isEngineRecommended: false,
        lastActivityAt: 45,
      },
    });
    assert.equal(fromCourse.kind, "in_progress_course");
    assert.equal(fromCourse.ctaLabel, "Resume course");

    const fromPlan = pickDashboardUpNext({
      activePlanSession: {
        courseTitle: "Intro to React & Component States",
        durationMinutes: 30,
        day: "Mon",
      },
    });
    assert.equal(fromPlan.kind, "plan_session");
  });

  it("persists custom dashboard section order cleanly without mutating storage during reads", () => {
    const origWindow = (globalThis as any).window;
    const map = new Map<string, string>();
    try {
      (globalThis as any).window = {
        localStorage: {
          getItem: (k: string) => map.get(k) ?? null,
          setItem: (k: string, v: string) => void map.set(k, v),
          removeItem: (k: string) => void map.delete(k),
          key: (idx: number) => Array.from(map.keys())[idx] ?? null,
          get length() {
            return map.size;
          },
        },
      };

      const uid = "stu_9";
      const custom = [...DEFAULT_DASHBOARD_LAYOUT].reverse();
      custom[0] = { ...custom[0], visible: false };
      saveDashboardLayout(uid, custom);

      const loaded = loadDashboardLayout(uid);
      assert.equal(loaded[0].id, custom[0].id);
      assert.equal(loaded[0].visible, false);

      const stats = computeOfflineCacheStats([
        { title: "Lesson 1", url: "https://example.com", cachedAt: Date.now() },
      ]);
      assert.equal(stats.fileCount, 1);
      assert.ok(stats.sizeMb >= 0);

      const { inProgress, recommended } = prepareDashboardCourses(
        [{ title: "HTML5, CSS3, & Modern Grid", subject: "Web", progress: 30, difficulty: "Beginner" }],
        [{ title: "Intro to React & Component States", subject: "React", difficulty: "Beginner", ai: true }],
      );
      assert.equal(inProgress.length, 1);
      assert.equal(recommended.length, 1);
      assert.equal(recommended[0].isEngineRecommended, true);
    } finally {
      (globalThis as any).window = origWindow;
    }
  });
});

describe("Route Resilience: Dynamic Import Retry, Loop Guard & 10s Abort Timeout", () => {
  it("retries transient dynamic import errors and succeeds", async () => {
    let attempts = 0;
    const mod = await lazyWithRetry(
      async () => {
        attempts += 1;
        if (attempts < 3) throw new Error("Failed to fetch dynamically imported module");
        return { default: "ok" };
      },
      { retries: 2, delayMs: 5, onChunkReload: () => false },
    );
    assert.equal(attempts, 3);
    assert.equal(mod.default, "ok");
  });

  it("triggers single guarded reload once via sessionStorage and avoids loops", async () => {
    const origWindow = (globalThis as any).window;
    const sess = new Map<string, string>();
    let reloads = 0;
    try {
      (globalThis as any).window = {
        sessionStorage: {
          getItem: (k: string) => sess.get(k) ?? null,
          setItem: (k: string, v: string) => void sess.set(k, v),
          removeItem: (k: string) => void sess.delete(k),
        },
      };

      const first = attemptGuardedReload(() => {
        reloads += 1;
      }, 1000);
      const second = attemptGuardedReload(() => {
        reloads += 1;
      }, 5000);

      assert.equal(first, true);
      assert.equal(second, false);
      assert.equal(reloads, 1);
      assert.ok(sess.get(CHUNK_RELOAD_GUARD_KEY));

      await assert.rejects(
        () =>
          lazyWithRetry(
            async () => {
              throw new Error("Failed to fetch dynamically imported module");
            },
            { retries: 1, delayMs: 5, onChunkReload: () => false },
          ),
        ChunkUpdateRequiredError,
      );
    } finally {
      (globalThis as any).window = origWindow;
    }
  });

  it("aborts and throws RequestTimeoutError on hanging loader", async () => {
    let aborted = false;
    await assert.rejects(
      () =>
        withTimeoutAndAbort(
          (signal) =>
            new Promise((_resolve) => {
              signal.addEventListener("abort", () => {
                aborted = true;
              });
            }),
          25,
          "Test loader",
        ),
      RequestTimeoutError,
    );
    assert.equal(aborted, true);
  });
});
