/**
 * Pure Analytics Helpers (Phase 2)
 * Computes real per-topic quiz breakdowns, shared date-range filtering across
 * tiles/charts/lists, multi-attempt deltas, and flashcard review storage.
 */

import { computeSafePercentage } from "./formatters.ts";

export interface QuizQuestionInput {
  question?: string;
  options?: string[];
  correctAnswer?: number;
  explanation?: string;
  topic?: string;
  skill?: string;
}

export interface TopicBreakdownRow {
  topic: string;
  correct: number;
  total: number;
  pct: number;
}

export function buildQuizTopicBreakdown(
  questions: QuizQuestionInput[],
  responses: any,
  fallbackTopic: string = "Core Concepts",
): TopicBreakdownRow[] {
  if (!Array.isArray(questions) || questions.length === 0) return [];
  const answerMap: Record<number, number> =
    responses?.selectedAnswers && typeof responses.selectedAnswers === "object"
      ? responses.selectedAnswers
      : typeof responses === "object" && responses && !Array.isArray(responses)
        ? responses
        : {};

  const buckets: Record<string, { correct: number; total: number }> = {};
  questions.forEach((q, idx) => {
    const rawTopic = q.topic || q.skill;
    const topic =
      rawTopic && rawTopic.trim().length > 0
        ? rawTopic.trim()
        : questions.length > 3
          ? `${fallbackTopic} (Part ${Math.floor(idx / 3) + 1})`
          : fallbackTopic;
    if (!buckets[topic]) buckets[topic] = { correct: 0, total: 0 };
    buckets[topic].total += 1;
    if (answerMap[idx] === q.correctAnswer) {
      buckets[topic].correct += 1;
    }
  });

  return Object.entries(buckets).map(([topic, stat]) => ({
    topic,
    correct: stat.correct,
    total: stat.total,
    pct: computeSafePercentage(stat.correct, stat.total),
  }));
}

export type DateRangeFilter = "7d" | "30d" | "all";

export function filterRecordsByDateRange<T extends { evaluatedAt?: string | null; created_at?: string | null }>(
  records: T[],
  range: DateRangeFilter,
  now: Date = new Date(),
): T[] {
  if (range === "all") return records;
  const days = range === "7d" ? 7 : 30;
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  return records.filter((r) => {
    const rawDate = r.evaluatedAt || r.created_at;
    if (!rawDate) return true;
    const ts = new Date(rawDate).getTime();
    if (Number.isNaN(ts)) return true;
    return ts >= cutoff;
  });
}

export function computeAttemptDelta(
  attempts: Array<{ attempt_number: number; score: number; max_score: number }>,
  currentAttemptNumber: number,
): { deltaPct: number; prevAttemptNumber: number } | null {
  if (!Array.isArray(attempts) || attempts.length <= 1) return null;
  const sorted = [...attempts].sort((a, b) => a.attempt_number - b.attempt_number);
  const idx = sorted.findIndex((a) => a.attempt_number === currentAttemptNumber);
  if (idx <= 0) return null;
  const curr = sorted[idx];
  const prev = sorted[idx - 1];
  const currPct = computeSafePercentage(curr.score, curr.max_score);
  const prevPct = computeSafePercentage(prev.score, prev.max_score);
  return {
    deltaPct: currPct - prevPct,
    prevAttemptNumber: prev.attempt_number,
  };
}

export interface SavedFlashcardItem {
  id: string;
  question: string;
  answer: string;
  explanation?: string;
  topic: string;
  savedAt: string;
}

export function loadSavedFlashcards(userId?: string | null): SavedFlashcardItem[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(`edusync_flashcards_${userId || "guest"}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFlashcardList(
  userId: string | null | undefined,
  cards: SavedFlashcardItem[],
): boolean {
  if (typeof window === "undefined" || !window.localStorage) return false;
  try {
    window.localStorage.setItem(`edusync_flashcards_${userId || "guest"}`, JSON.stringify(cards));
    return true;
  } catch {
    return false;
  }
}
