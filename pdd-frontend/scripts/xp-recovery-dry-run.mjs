/**
 * One-Time XP Recovery Dry-Run Script (Phase 1 Item 8)
 *
 * Usage:
 *   node scripts/xp-recovery-dry-run.mjs --sample
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/xp-recovery-dry-run.mjs
 *
 * NEVER writes to Supabase; prints a dry-run diff table of users whose stored XP differs
 * from recomputed XP under the new score-scaled + 50%-capped penalty rules.
 */

import { recomputeUserXpFromRecords } from "../src/lib/xp-rules.ts";

const isSample = process.argv.includes("--sample") || !process.env.SUPABASE_URL;

async function run() {
  let rows = [];

  if (isSample) {
    console.log("[XP Recovery Dry-Run] Running in --sample verification mode (no database writes).");
    rows = [
      {
        id: "user_demo_1",
        email: "alex@edusync.ai",
        storedXp: 0, // wiped by legacy penalty poll
        submissions: [{ baseReward: 800, scorePct: 100 }],
        coursesCompletedCount: 1,
        penaltiesDeducted: 0,
      },
      {
        id: "user_demo_2",
        email: "priya@edusync.ai",
        storedXp: 1700,
        submissions: [
          { baseReward: 800, scorePct: 100 },
          { baseReward: 800, scorePct: 75 },
        ],
        coursesCompletedCount: 2,
        penaltiesDeducted: 0,
      },
    ];
  } else {
    const url = process.env.SUPABASE_URL.replace(/\/$/, "");
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;
    const headers = { apikey: key, Authorization: `Bearer ${key}` };

    const profRes = await fetch(`${url}/rest/v1/profiles?select=id,email,xp,courses_completed`, { headers });
    const profiles = await profRes.json();

    for (const p of profiles) {
      const subRes = await fetch(
        `${url}/rest/v1/assessments?user_id=eq.${p.id}&status=eq.submitted&select=id,score,xp_reward`,
        { headers },
      );
      const subs = (await subRes.json()) || [];
      const penRes = await fetch(
        `${url}/rest/v1/xp_transactions?user_id=eq.${p.id}&delta=lt.0&select=delta`,
        { headers },
      );
      const pens = Array.isArray(await penRes.clone().json().catch(() => []))
        ? await penRes.json()
        : [];
      const penaltiesDeducted = pens.reduce((s, t) => s + Math.abs(t.delta || 0), 0);

      rows.push({
        id: p.id,
        email: p.email,
        storedXp: p.xp ?? 0,
        submissions: subs.map((s) => ({
          baseReward: s.xp_reward ?? 800,
          scorePct: typeof s.score === "number" ? s.score : 100,
        })),
        coursesCompletedCount: p.courses_completed ?? 0,
        penaltiesDeducted,
      });
    }
  }

  const diffs = rows
    .map((r) => {
      const calc = recomputeUserXpFromRecords(r);
      return { user: r.email || r.id, ...calc };
    })
    .filter((d) => d.difference !== 0);

  console.log(`\nChecked ${rows.length} user(s); ${diffs.length} differ from recomputed XP:\n`);
  if (diffs.length > 0) {
    console.table(diffs);
  }
}

run().catch((err) => {
  console.error("Dry-run failed:", err);
  process.exit(1);
});

