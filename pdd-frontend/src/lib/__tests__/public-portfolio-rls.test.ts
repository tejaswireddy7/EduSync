import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  evaluatePortfolioAccess,
  isValidOptionalHttpsUrl,
  sanitizeHttpsUrl,
  sanitizePortfolioRecord,
  validatePortfolioUsername,
  type PublicPortfolioRecord,
} from "../public-portfolio.ts";

/**
 * In-memory simulator of the Postgres RLS policies & BEFORE INSERT/UPDATE trigger
 * defined in 20261226_batch1_xp_resources_portfolio.sql and 20261226_public_portfolios_security.sql.
 */
interface PeerConnectionRow {
  sender_id: string;
  receiver_id: string;
  status: "pending" | "accepted" | "rejected";
}

function simulateDbBeforeTrigger(row: PublicPortfolioRecord): PublicPortfolioRecord {
  return sanitizePortfolioRecord(row);
}

function canRlsSelect(
  row: PublicPortfolioRecord,
  viewerId: string | null,
  connections: PeerConnectionRow[],
): boolean {
  if (row.visibility === "public") return true;
  if (viewerId && viewerId === row.user_id) return true;
  if (row.visibility === "connections" && viewerId) {
    return connections.some(
      (pc) =>
        pc.status === "accepted" &&
        ((pc.sender_id === viewerId && pc.receiver_id === row.user_id) ||
          (pc.receiver_id === viewerId && pc.sender_id === row.user_id)),
    );
  }
  return false;
}

function canRlsWrite(row: PublicPortfolioRecord, actorId: string | null): boolean {
  return Boolean(actorId && row.user_id && actorId === row.user_id);
}

const baseRow: PublicPortfolioRecord = {
  username: "tejaswi_dev",
  user_id: "user-owner-1",
  visibility: "public",
  name: "Tejaswi",
  headline: "Frontend Engineer",
  open_to_opportunities: true,
  github_url: "https://github.com/tejaswi",
  linkedin_url: "https://linkedin.com/in/tejaswi",
  website_url: "https://tejaswi.dev",
  skills: [],
  projects: [],
  badges: [],
  show_scores: false,
  xp: 500,
  streak: 3,
  courses_completed: 1,
  assessments_passed: 4,
  career_fit_score: 91,
};

test("public_portfolios RLS: anonymous can read public rows, never private or connections rows", () => {
  const publicRow = simulateDbBeforeTrigger({ ...baseRow, visibility: "public" });
  const privateRow = simulateDbBeforeTrigger({ ...baseRow, visibility: "private" });
  const connRow = simulateDbBeforeTrigger({ ...baseRow, visibility: "connections" });

  assert.equal(canRlsSelect(publicRow, null, []), true);
  assert.equal(canRlsSelect(privateRow, null, []), false);
  assert.equal(canRlsSelect(connRow, null, []), false);

  assert.equal(evaluatePortfolioAccess(privateRow, null).status, "private");
  assert.equal(evaluatePortfolioAccess(connRow, null).status, "private");
});

test("public_portfolios RLS: connections visibility requires an accepted peer_connections row", () => {
  const connRow = simulateDbBeforeTrigger({ ...baseRow, visibility: "connections" });
  const pending: PeerConnectionRow[] = [
    { sender_id: "user-peer-2", receiver_id: "user-owner-1", status: "pending" },
  ];
  const accepted: PeerConnectionRow[] = [
    { sender_id: "user-peer-2", receiver_id: "user-owner-1", status: "accepted" },
  ];

  assert.equal(canRlsSelect(connRow, "user-stranger", accepted), false);
  assert.equal(canRlsSelect(connRow, "user-peer-2", pending), false);
  assert.equal(canRlsSelect(connRow, "user-peer-2", accepted), true);
  assert.equal(
    evaluatePortfolioAccess(connRow, "user-peer-2", { viewerIsAcceptedConnection: false }).status,
    "private",
  );
  assert.equal(
    evaluatePortfolioAccess(connRow, "user-peer-2", { viewerIsAcceptedConnection: true }).status,
    "visible",
  );
});

test("public_portfolios RLS: rejects writes from any user other than row owner", () => {
  assert.equal(canRlsWrite(baseRow, null), false);
  assert.equal(canRlsWrite(baseRow, "user-attacker-99"), false);
  assert.equal(canRlsWrite(baseRow, "user-owner-1"), true);
});

test("show_scores = false nulls score columns at trigger/sanitize layer and client never exposes them", () => {
  const triggered = simulateDbBeforeTrigger({
    ...baseRow,
    show_scores: false,
    assessments_passed: 7,
    career_fit_score: 94,
  });
  assert.equal(triggered.assessments_passed, null);
  assert.equal(triggered.career_fit_score, null);

  // Even if tampered raw values existed, owner and visitor get null when show_scores is false
  const ownerAccess = evaluatePortfolioAccess({ ...baseRow, show_scores: false }, "user-owner-1");
  assert.equal(ownerAccess.status, "visible");
  if (ownerAccess.status === "visible") {
    assert.equal(ownerAccess.portfolio.assessments_passed, null);
    assert.equal(ownerAccess.portfolio.career_fit_score, null);
  }
});

test("username validator enforces length, allowed chars, lowercase normalization, and reserved names", () => {
  assert.equal(validatePortfolioUsername("ab").valid, false);
  assert.equal(validatePortfolioUsername("a".repeat(33)).valid, false);
  assert.equal(validatePortfolioUsername("-badstart").valid, false);
  assert.equal(validatePortfolioUsername("bad$char").valid, false);
  assert.equal(validatePortfolioUsername("admin").valid, false);
  assert.equal(validatePortfolioUsername("API").valid, false);
  assert.equal(validatePortfolioUsername("settings").valid, false);
  assert.equal(validatePortfolioUsername("u").valid, false);

  const ok = validatePortfolioUsername("Tejaswi-Dev_01");
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, "tejaswi-dev_01");
});

test("URL sanitizer strictly enforces https:// links and rejects http:// or javascript:", () => {
  assert.equal(isValidOptionalHttpsUrl(""), true);
  assert.equal(isValidOptionalHttpsUrl("http://github.com/user"), false);
  assert.equal(isValidOptionalHttpsUrl("javascript:alert(1)"), false);
  assert.equal(isValidOptionalHttpsUrl("https://github.com/user"), true);
  assert.equal(sanitizeHttpsUrl("http://example.com"), null);
  assert.equal(sanitizeHttpsUrl("javascript:void(0)"), null);
  assert.equal(sanitizeHttpsUrl("https://linkedin.com/in/test"), "https://linkedin.com/in/test");
});

test("SQL migration declares BEFORE INSERT/UPDATE trigger, lower(username) unique index, and peer_connections RLS", () => {
  const migrationPath = path.resolve(
    process.cwd(),
    "supabase/migrations/20261226_public_portfolios_security.sql",
  );
  const sql = fs.readFileSync(migrationPath, "utf8");
  assert.match(sql, /before insert or update on public\.public_portfolios/i);
  assert.match(sql, /if new\.show_scores is false then/i);
  assert.match(sql, /public_portfolios_username_lower_uidx/i);
  assert.match(sql, /on public\.public_portfolios \(lower\(username\)\)/i);
  assert.match(sql, /from public\.peer_connections/i);
  assert.match(sql, /\^https:\/\//i);
});
