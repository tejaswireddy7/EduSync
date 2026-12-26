import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AwardFill,
  Bookmark,
  BookmarkCheckFill,
  CheckCircleFill,
  ChevronDown,
  ChevronRight,
  Download,
  ExclamationTriangleFill,
  FileEarmarkText,
  LightningChargeFill,
  PlayFill,
  Search,
  Share,
  ShieldCheck,
  XCircleFill,
} from "react-bootstrap-icons";
import { ArrowDownRight, ArrowUpRight, RotateCw } from "lucide-react";
import { useProgress } from "@/lib/useProgress";
import {
  AssessmentSubmissionRecord,
  DBEvaluation,
  fetchAssessmentSubmissions,
  fetchDBAssessments,
  fetchDBEvaluation,
} from "@/lib/supabase-db";
import { supabase } from "@/lib/supabase";
import { withTimeoutAndAbort } from "@/lib/route-resilience";
import {
  computeAttemptDelta,
  DateRangeFilter,
  filterRecordsByDateRange,
  loadSavedFlashcards,
  SavedFlashcardItem,
  saveFlashcardList,
} from "@/lib/analytics-helpers";
import {
  computeSafePercentage,
  formatCompactNumber,
  formatDateWithYear,
  pluralize,
} from "@/lib/formatters";
import { cn } from "@/lib/utils";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Progress, ProgressRing } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { AnimatedNumber } from "@/components/motion";

export interface EvaluationHubWebProps {
  focusDomain: string;
  proficiency: string;
}

interface GradedSummaryItem {
  id: string;
  title: string;
  subject: string;
  scorePct: number;
  evaluatedAt: string;
  xpAwarded: number;
  raw: any;
}

export function EvaluationHubWeb({ focusDomain, proficiency }: EvaluationHubWebProps) {
  const navigate = useNavigate();
  const progress = useProgress();
  const userId = progress.userId;

  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [submittedAssessments, setSubmittedAssessments] = useState<GradedSummaryItem[]>([]);

  // URL search params for shareable / persistent selection (?assessment=ID&attempt=N)
  const initialParams = useMemo(() => {
    if (typeof window === "undefined") return { assessment: null, attempt: null };
    const sp = new URLSearchParams(window.location.search);
    return {
      assessment: sp.get("assessment"),
      attempt: sp.get("attempt") ? Number(sp.get("attempt")) : null,
    };
  }, []);

  const [selectedId, setSelectedId] = useState<string | null>(initialParams.assessment);
  const [selectedAttemptNum, setSelectedAttemptNum] = useState<number | null>(
    initialParams.attempt,
  );
  const [dateRange, setDateRange] = useState<DateRangeFilter>("all");

  // Combobox / Mobile Sheet Selector state
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [selectorQuery, setSelectorQuery] = useState("");
  const [highlightedIdx, setHighlightedIdx] = useState(0);

  // Active evaluation + attempts detail state with sequence guard
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<DBEvaluation | null>(null);
  const [attempts, setAttempts] = useState<AssessmentSubmissionRecord[]>([]);
  const requestSeqRef = useRef(0);

  // Answer sheet controls
  const [answerFilter, setAnswerFilter] = useState<"all" | "correct" | "incorrect">("all");
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);
  const [flashcards, setFlashcards] = useState<SavedFlashcardItem[]>(() =>
    loadSavedFlashcards(userId),
  );

  useEffect(() => {
    setFlashcards(loadSavedFlashcards(userId));
  }, [userId]);

  const syncUrlParams = useCallback((assId: string | null, attemptNum: number | null) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (assId) url.searchParams.set("assessment", assId);
    else url.searchParams.delete("assessment");
    if (attemptNum && attemptNum > 1) url.searchParams.set("attempt", String(attemptNum));
    else url.searchParams.delete("attempt");
    window.history.replaceState({}, "", url.toString());
  }, []);

  const loadSubmittedList = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const uid = user?.id || userId;
      if (!uid) {
        setSubmittedAssessments([]);
        setListLoading(false);
        return;
      }

      const dbAssessments = await withTimeoutAndAbort(
        () => fetchDBAssessments(uid, focusDomain, proficiency),
        10_000,
        "Analytics assessments",
      );
      const submitted = dbAssessments
        .filter((a: any) => a.status === "submitted")
        .map((a: any) => {
          const scorePct =
            typeof a.score === "number"
              ? Math.max(0, Math.min(100, Math.round(a.score)))
              : typeof a.responses?.selectedAnswers === "object" && Array.isArray(a.questions)
                ? computeSafePercentage(
                    a.questions.filter(
                      (q: any, i: number) => a.responses.selectedAnswers[i] === q.correctAnswer,
                    ).length,
                    a.questions.length,
                  )
                : 100;
          const evaluatedAt =
            a.responses?.submittedAt || a.due_date || a.start_date || new Date().toISOString();
          return {
            id: a.id,
            title: a.title,
            subject: a.subject || focusDomain,
            scorePct,
            evaluatedAt,
            xpAwarded: typeof a.xp_reward === "number" ? Math.round((a.xp_reward * Math.max(10, scorePct)) / 100) : Math.round((800 * Math.max(10, scorePct)) / 100),
            raw: a,
          };
        });

      setSubmittedAssessments(submitted);
      if (submitted.length > 0) {
        setSelectedId((prev) => {
          const exists = prev && submitted.some((s) => s.id === prev);
          return exists ? prev : submitted[0].id;
        });
      } else {
        setSelectedId(null);
      }
    } catch (err: any) {
      setListError(err?.message || "Failed to load evaluated assessments.");
    } finally {
      setListLoading(false);
    }
  }, [userId, focusDomain, proficiency]);

  // Load initial list & refetch when a submission occurs or window regains focus
  useEffect(() => {
    void loadSubmittedList();
  }, [loadSubmittedList]);

  useEffect(() => {
    const onFocus = () => void loadSubmittedList();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadSubmittedList]);

  // Filtered dataset shared across summary tiles, Recharts, and selector
  const filteredAssessments = useMemo(
    () => filterRecordsByDateRange(submittedAssessments, dateRange),
    [submittedAssessments, dateRange],
  );

  // Selected item summary
  const selectedSummary = useMemo(
    () =>
      filteredAssessments.find((a) => a.id === selectedId) ||
      submittedAssessments.find((a) => a.id === selectedId) ||
      filteredAssessments[0] ||
      null,
    [filteredAssessments, submittedAssessments, selectedId],
  );

  // Fetch evaluation + attempts for selectedId with sequence cancellation guard
  const loadSelectedEvaluation = useCallback(async () => {
    if (!selectedSummary) {
      setEvaluation(null);
      setAttempts([]);
      return;
    }

    const reqId = ++requestSeqRef.current;
    setEvalLoading(true);
    setEvalError(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const uid = user?.id || userId;
      if (!uid) return;

      const [dbEval, subAttempts] = await Promise.all([
        fetchDBEvaluation(
          uid,
          selectedSummary.id,
          selectedSummary.title,
          selectedSummary.subject || focusDomain,
          proficiency,
        ),
        fetchAssessmentSubmissions(uid, selectedSummary.id),
      ]);

      // Sequence guard: discard stale out-of-order response
      if (reqId !== requestSeqRef.current) return;

      setEvaluation(dbEval);
      setAttempts(subAttempts);

      const resolvedAttempt =
        selectedAttemptNum && subAttempts.some((a) => a.attempt_number === selectedAttemptNum)
          ? selectedAttemptNum
          : subAttempts.length > 0
            ? subAttempts[subAttempts.length - 1].attempt_number
            : null;
      setSelectedAttemptNum(resolvedAttempt);
      syncUrlParams(selectedSummary.id, resolvedAttempt);
    } catch (err: any) {
      if (reqId !== requestSeqRef.current) return;
      setEvalError(err?.message || "Unable to load detailed evaluation metrics.");
    } finally {
      if (reqId === requestSeqRef.current) {
        setEvalLoading(false);
      }
    }
  }, [selectedSummary, userId, focusDomain, proficiency, selectedAttemptNum, syncUrlParams]);

  useEffect(() => {
    void loadSelectedEvaluation();
  }, [selectedSummary?.id]);

  // Active attempt override (when multiple attempts exist and user picks an earlier attempt)
  const activeAttemptRecord = useMemo(() => {
    if (attempts.length === 0 || !selectedAttemptNum) return null;
    return attempts.find((a) => a.attempt_number === selectedAttemptNum) || attempts[attempts.length - 1];
  }, [attempts, selectedAttemptNum]);

  const attemptDelta = useMemo(() => {
    if (!selectedAttemptNum || attempts.length <= 1) return null;
    return computeAttemptDelta(attempts, selectedAttemptNum);
  }, [attempts, selectedAttemptNum]);

  const activeRubric =
    activeAttemptRecord?.rubric && activeAttemptRecord.rubric.length > 0
      ? activeAttemptRecord.rubric
      : evaluation?.rubric || [];

  const activeScore = activeAttemptRecord ? activeAttemptRecord.score : evaluation?.score ?? 0;
  const activeMaxScore = activeAttemptRecord ? activeAttemptRecord.max_score : evaluation?.max_score ?? 0;
  const activePct = computeSafePercentage(activeScore, activeMaxScore);

  const reviewerLabel = useMemo(() => {
    const revName = activeAttemptRecord?.reviewer_name || evaluation?.mentor;
    const revType = activeAttemptRecord?.review_type || evaluation?.review_type;
    if (revName && revName !== "Verified by Mentor Priya M." && revName !== "Automatically graded") {
      const dateSuffix =
        activeAttemptRecord?.reviewed_at || evaluation?.reviewed_at
          ? ` on ${formatDateWithYear(activeAttemptRecord?.reviewed_at || evaluation?.reviewed_at)}`
          : "";
      return `${revType === "mentor" ? "Verified by" : "Reviewed by"} ${revName}${dateSuffix}`;
    }
    return "Automatically graded";
  }, [activeAttemptRecord, evaluation]);

  // Date-range filtered overview stats & chart series
  const overviewStats = useMemo(() => {
    const count = filteredAssessments.length;
    const avg =
      count > 0
        ? Math.round(filteredAssessments.reduce((s, a) => s + a.scorePct, 0) / count)
        : 0;
    const totalXpEarned = filteredAssessments.reduce((s, a) => s + a.xpAwarded, 0);
    const byTopic: Record<string, number[]> = {};
    for (const a of filteredAssessments) {
      if (!byTopic[a.subject]) byTopic[a.subject] = [];
      byTopic[a.subject].push(a.scorePct);
    }
    const topicRank = Object.entries(byTopic)
      .map(([topic, scores]) => ({
        topic,
        score: Math.round(scores.reduce((s, n) => s + n, 0) / scores.length),
      }))
      .sort((a, b) => b.score - a.score);

    return {
      count,
      avg,
      totalXpEarned,
      bestTopic: topicRank[0]?.topic || "—",
      trendSeries: [...filteredAssessments]
        .sort((a, b) => new Date(a.evaluatedAt).getTime() - new Date(b.evaluatedAt).getTime())
        .map((item) => ({
          name: item.title.length > 16 ? `${item.title.slice(0, 15)}…` : item.title,
          score: item.scorePct,
          date: formatDateWithYear(item.evaluatedAt),
        })),
      topicSeries: topicRank,
    };
  }, [filteredAssessments]);

  const filteredAnswers = useMemo(() => {
    const list = evaluation?.answers || [];
    if (answerFilter === "correct") return list.filter((a) => a.verdict === "correct");
    if (answerFilter === "incorrect") return list.filter((a) => a.verdict !== "correct");
    return list;
  }, [evaluation?.answers, answerFilter]);

  const toggleFlashcardSave = (ans: DBEvaluation["answers"][number], idx: number) => {
    const cardId = `${selectedSummary?.id || "eval"}_q_${idx}`;
    const alreadySaved = flashcards.some((c) => c.id === cardId);
    const prevSnapshot = flashcards;

    const next = alreadySaved
      ? flashcards.filter((c) => c.id !== cardId)
      : [
          {
            id: cardId,
            question: ans.q,
            answer: ans.correctOption || ans.feedback || ans.student,
            explanation: ans.feedback,
            topic: ans.topic || selectedSummary?.subject || focusDomain,
            savedAt: new Date().toISOString(),
          },
          ...flashcards,
        ];

    // Optimistic update + rollback on storage failure
    setFlashcards(next);
    const ok = saveFlashcardList(userId, next);
    if (!ok) {
      setFlashcards(prevSnapshot);
      toast.error("Could not update flashcards in local storage.");
      return;
    }

    toast.success(alreadySaved ? "Removed from Flashcards" : "Saved to Review Flashcards", {
      action: {
        label: "Undo",
        onClick: () => {
          setFlashcards(prevSnapshot);
          saveFlashcardList(userId, prevSnapshot);
        },
      },
    });
  };

  const handleExportReport = () => {
    if (!selectedSummary || !evaluation) {
      toast.error("Select an evaluated assessment first.");
      return;
    }
    try {
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${selectedSummary.title} — Analytics Report</title>
<style>body{font-family:system-ui,sans-serif;max-width:780px;margin:32px auto;padding:0 16px;color:#0f172a}
h1{margin-bottom:4px}.muted{color:#64748b;font-size:13px}table{width:100%;border-collapse:collapse;margin-top:16px}
th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:13px}th{background:#f8fafc}</style></head>
<body><h1>${selectedSummary.title}</h1>
<p class="muted">${reviewerLabel} · Evaluated ${formatDateWithYear(selectedSummary.evaluatedAt)} · Score: ${activeScore}/${activeMaxScore} (${activePct}%)</p>
<p>${evaluation.ai_feedback}</p>
<h2>Topic Breakdown</h2>
<table><thead><tr><th>Criterion</th><th>Score</th><th>Note</th></tr></thead><tbody>
${activeRubric.map((r) => `<tr><td>${r.criterion}</td><td>${r.score}/${r.max}</td><td>${r.note || ""}</td></tr>`).join("")}
</tbody></table>
<h2>Answers</h2>
<table><thead><tr><th>Question</th><th>Response</th><th>Result</th></tr></thead><tbody>
${(evaluation.answers || []).map((a) => `<tr><td>${a.q}</td><td>${a.student}</td><td>${a.marks}</td></tr>`).join("")}
</tbody></table></body></html>`;

      const blob = new Blob([html], { type: "text/html" });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${selectedSummary.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-report.html`;
      a.click();
      URL.revokeObjectURL(blobUrl);
      toast.success("Analytics report exported");
    } catch {
      window.print();
    }
  };

  const handleShareResult = async () => {
    try {
      const shareUrl = window.location.href;
      await navigator.clipboard?.writeText(shareUrl);
      toast.success("Shareable analytics link copied", {
        description: selectedSummary
          ? `${selectedSummary.title} (${activePct}%)`
          : undefined,
      });
    } catch {
      toast.error("Failed to copy link to clipboard.");
    }
  };

  const comboboxFiltered = useMemo(() => {
    const q = selectorQuery.trim().toLowerCase();
    return submittedAssessments.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.subject.toLowerCase().includes(q),
    );
  }, [submittedAssessments, selectorQuery]);

  const isMobile = typeof window !== "undefined" && window.innerWidth < 768;

  if (listLoading) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-[18px]" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-[22px]" />
        <Skeleton className="h-72 rounded-[22px]" />
      </div>
    );
  }

  if (listError) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
        <EmptyState
          icon={<ExclamationTriangleFill className="h-6 w-6 text-warning" />}
          title="Could not load analytics"
          description={listError}
          primaryAction={{ label: "Retry", onClick: () => void loadSubmittedList() }}
        />
      </div>
    );
  }

  if (submittedAssessments.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-medium text-text-muted">
          <button
            type="button"
            onClick={() => navigate({ to: "/" })}
            className="hover:text-text cursor-pointer rounded px-1"
          >
            Home
          </button>
          <ChevronRight className="h-3 w-3" />
          <span className="font-semibold text-text">Analytics</span>
        </nav>
        <EmptyState
          icon={<AwardFill className="h-7 w-7" />}
          title="Complete an assessment to see analytics"
          description="Once you submit a quiz or coding project in Assessments, your real score trends, per-topic breakdown, rubric feedback, and answer sheet will appear here."
          primaryAction={{
            label: "Start an Assessment",
            icon: <PlayFill className="h-4 w-4" />,
            onClick: () => navigate({ to: "/assessments" }),
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 space-y-6 pb-28">
      {/* Header + Breadcrumb + Export/Share Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-text-muted"
          >
            <button
              type="button"
              onClick={() => navigate({ to: "/" })}
              className="hover:text-text rounded px-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Home
            </button>
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
            <span className="font-semibold text-text">Analytics</span>
          </nav>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-text">
            Performance Analytics
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Real-time rubric evaluations, multi-attempt trends, and answer review synced with your XP ledger.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Shared Date-Range Filter */}
          <div
            role="group"
            aria-label="Filter analytics date range"
            className="inline-flex rounded-xl border border-border bg-surface-2/70 p-1"
          >
            {(
              [
                { id: "7d", label: "7d" },
                { id: "30d", label: "30d" },
                { id: "all", label: "All time" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDateRange(opt.id)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer",
                  dateRange === opt.id
                    ? "bg-surface text-text shadow-xs border border-border"
                    : "text-text-muted hover:text-text",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportReport}
            className="h-9 rounded-xl gap-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export report</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleShareResult()}
            className="h-9 rounded-xl gap-1.5 text-xs"
          >
            <Share className="h-3.5 w-3.5" />
            <span>Share</span>
          </Button>
        </div>
      </div>

      {/* Filtered Overview Stat Tiles (same dataset as charts!) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-[18px] border border-border bg-surface p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
            Evaluated
          </span>
          <p className="mt-1 font-display text-2xl font-extrabold text-text tabular-nums">
            <AnimatedNumber value={overviewStats.count} />
          </p>
          <span className="text-xs text-text-muted">
            {pluralize(overviewStats.count, "assessment")}
          </span>
        </div>

        <div className="rounded-[18px] border border-border bg-surface p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
            Average Score
          </span>
          <p className="mt-1 font-display text-2xl font-extrabold text-primary tabular-nums">
            <AnimatedNumber value={overviewStats.avg} suffix="%" />
          </p>
          <span className="text-xs text-text-muted">Across filtered results</span>
        </div>

        <div className="rounded-[18px] border border-border bg-surface p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
            XP Earned (Period)
          </span>
          <p className="mt-1 font-display text-2xl font-extrabold text-text tabular-nums">
            {formatCompactNumber(overviewStats.totalXpEarned)} XP
          </p>
          <span className="text-xs text-text-muted">
            {progress.xp.toLocaleString()} total balance
          </span>
        </div>

        <div className="rounded-[18px] border border-border bg-surface p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
            Strongest Topic
          </span>
          <p className="mt-1 font-display text-lg font-extrabold text-success truncate">
            {overviewStats.bestTopic}
          </p>
          <span className="text-xs text-text-muted">Highest avg accuracy</span>
        </div>
      </div>

      {/* Overview Charts (Recharts synced with filtered dataset) */}
      {overviewStats.trendSeries.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-[22px] border border-border bg-surface p-5 lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-text">Score Trend</h2>
              <Badge variant="subtle" size="sm">
                {pluralize(overviewStats.trendSeries.length, "point")}
              </Badge>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={overviewStats.trendSeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="evalScoreArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="name" tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      borderRadius: 12,
                      color: "var(--text)",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    fill="url(#evalScoreArea)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-[22px] border border-border bg-surface p-5 lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-text">Topic Mastery</h2>
              <span className="text-xs text-text-muted">Avg %</span>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {overviewStats.topicSeries.length >= 3 ? (
                  <RadarChart data={overviewStats.topicSeries}>
                    <PolarGrid stroke="var(--border)" />
                    <PolarAngleAxis
                      dataKey="topic"
                      tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                    />
                    <Radar
                      dataKey="score"
                      stroke="var(--accent)"
                      fill="var(--accent)"
                      fillOpacity={0.28}
                    />
                  </RadarChart>
                ) : (
                  <BarChart data={overviewStats.topicSeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <XAxis dataKey="topic" tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "var(--surface)",
                        borderColor: "var(--border)",
                        borderRadius: 12,
                        color: "var(--text)",
                      }}
                    />
                    <Bar dataKey="score" fill="var(--accent)" radius={[8, 8, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* SEARCHABLE ASSESSMENT SELECTOR + MULTI-ATTEMPT BAR */}
      <div className="relative rounded-[20px] border border-border bg-surface p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 min-w-0">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={selectorOpen}
            onClick={() => {
              setSelectorOpen((o) => !o);
              setHighlightedIdx(0);
            }}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/60 px-3.5 py-2.5 text-left hover:border-primary/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-text-muted">
                Selected Assessment
              </span>
              <span className="block truncate font-display text-sm font-bold text-text">
                {selectedSummary?.title}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {selectedSummary && (
                <>
                  <Badge variant="subtle" size="sm">
                    {selectedSummary.scorePct}%
                  </Badge>
                  <span className="hidden sm:inline text-xs text-text-muted">
                    {formatDateWithYear(selectedSummary.evaluatedAt)}
                  </span>
                </>
              )}
              <ChevronDown className="h-4 w-4 text-text-muted" />
            </div>
          </button>

          {/* Desktop Dropdown Combobox */}
          {selectorOpen && !isMobile && (
            <div
              role="listbox"
              aria-label="Choose evaluated assessment"
              className="absolute left-0 right-0 top-full z-40 mt-2 rounded-2xl border border-border bg-surface p-2 shadow-xl space-y-2"
            >
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted" />
                <Input
                  autoFocus
                  value={selectorQuery}
                  onChange={(e) => {
                    setSelectorQuery(e.target.value);
                    setHighlightedIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      setHighlightedIdx((i) => Math.min(comboboxFiltered.length - 1, i + 1));
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      setHighlightedIdx((i) => Math.max(0, i - 1));
                    } else if (e.key === "Enter" && comboboxFiltered[highlightedIdx]) {
                      e.preventDefault();
                      const chosen = comboboxFiltered[highlightedIdx];
                      setSelectedId(chosen.id);
                      setSelectedAttemptNum(null);
                      setSelectorOpen(false);
                    } else if (e.key === "Escape") {
                      setSelectorOpen(false);
                    }
                  }}
                  placeholder="Filter evaluated assessments..."
                  className="h-9 pl-8 text-xs rounded-xl"
                />
              </div>

              <div className="max-h-60 overflow-y-auto space-y-1">
                {comboboxFiltered.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={item.id === selectedSummary?.id}
                    onClick={() => {
                      setSelectedId(item.id);
                      setSelectedAttemptNum(null);
                      setSelectorOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer",
                      idx === highlightedIdx || item.id === selectedSummary?.id
                        ? "bg-primary/12 text-text font-bold"
                        : "hover:bg-surface-2 text-text",
                    )}
                  >
                    <span className="truncate">{item.title}</span>
                    <span className="flex items-center gap-2 shrink-0 text-text-muted">
                      <Badge variant="outline" size="sm">
                        {item.scorePct}%
                      </Badge>
                      <span>{formatDateWithYear(item.evaluatedAt)}</span>
                    </span>
                  </button>
                ))}
                {comboboxFiltered.length === 0 && (
                  <p className="py-4 text-center text-xs text-text-muted">No matching assessments.</p>
                )}
              </div>
            </div>
          )}

          {/* Mobile Drawer Sheet */}
          {isMobile && (
            <Drawer open={selectorOpen} onOpenChange={setSelectorOpen}>
              <DrawerContent className="max-h-[80dvh]">
                <DrawerHeader>
                  <DrawerTitle>Select Assessment</DrawerTitle>
                  <DrawerDescription>Choose an evaluated submission</DrawerDescription>
                </DrawerHeader>
                <div className="px-4 pb-6 space-y-3 overflow-y-auto">
                  <Input
                    value={selectorQuery}
                    onChange={(e) => setSelectorQuery(e.target.value)}
                    placeholder="Search assessments..."
                    className="h-10 rounded-xl"
                  />
                  <div className="space-y-1.5">
                    {comboboxFiltered.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(item.id);
                          setSelectedAttemptNum(null);
                          setSelectorOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/60 p-3 text-left text-xs"
                      >
                        <span className="font-bold text-text truncate">{item.title}</span>
                        <Badge variant="subtle" size="sm">
                          {item.scorePct}% • {formatDateWithYear(item.evaluatedAt)}
                        </Badge>
                      </button>
                    ))}
                  </div>
                </div>
              </DrawerContent>
            </Drawer>
          )}
        </div>

        {/* Attempt Switcher (hidden if only 0 or 1 attempt exists) */}
        {attempts.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="text-xs font-semibold text-text-muted">Attempt:</span>
            {attempts.map((att) => (
              <button
                key={att.id}
                type="button"
                onClick={() => {
                  setSelectedAttemptNum(att.attempt_number);
                  syncUrlParams(selectedSummary?.id || null, att.attempt_number);
                }}
                className={cn(
                  "rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer",
                  selectedAttemptNum === att.attempt_number
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-surface-2 text-text-muted hover:text-text",
                )}
              >
                #{att.attempt_number} ({computeSafePercentage(att.score, att.max_score)}%)
              </button>
            ))}
            {attemptDelta && (
              <Badge
                variant={attemptDelta.deltaPct >= 0 ? "success" : "warning"}
                size="sm"
              >
                {attemptDelta.deltaPct >= 0 ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" />
                )}
                {attemptDelta.deltaPct >= 0 ? `+${attemptDelta.deltaPct}%` : `${attemptDelta.deltaPct}%`} vs #{attemptDelta.prevAttemptNumber}
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* EVALUATION DETAIL CONTENT */}
      {evalLoading ? (
        <Skeleton className="h-72 rounded-[22px]" />
      ) : evalError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-5 text-sm text-text"
        >
          <span>{evalError}</span>
          <Button size="sm" variant="outline" onClick={() => void loadSelectedEvaluation()}>
            <RotateCw className="h-3.5 w-3.5 mr-1.5" />
            Retry
          </Button>
        </div>
      ) : evaluation ? (
        <div className="space-y-6">
          {/* Main Score + Transparent Rubric */}
          <div className="rounded-[24px] border border-border bg-surface p-6 shadow-sm space-y-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="subtle" size="sm">
                    <ShieldCheck className="h-3 w-3 mr-1" />
                    {reviewerLabel}
                  </Badge>
                  {evaluation.evaluated_at && (
                    <span className="text-xs text-text-muted">
                      {formatDateWithYear(evaluation.evaluated_at)}
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl font-extrabold text-text">
                  {evaluation.assessment_title}
                </h2>
                <p className="text-sm text-text-muted max-w-2xl">{evaluation.ai_feedback}</p>
              </div>

              <div className="flex items-center gap-4 rounded-2xl border border-primary/25 bg-primary/8 px-5 py-4 shrink-0">
                <ProgressRing value={activePct} size={74} strokeWidth={7} />
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    Total Score
                  </span>
                  <p className="font-display text-2xl font-extrabold text-text tabular-nums">
                    {activeScore}/{activeMaxScore}
                  </p>
                </div>
              </div>
            </div>

            {activeRubric.length > 0 && (
              <div className="space-y-3 border-t border-border pt-5">
                <h3 className="font-display text-sm font-bold text-text">
                  Topic &amp; Criterion Breakdown
                </h3>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {activeRubric.map((r) => {
                    const pct = computeSafePercentage(r.score, r.max);
                    return (
                      <div
                        key={r.criterion}
                        className="rounded-2xl border border-border bg-surface-2/40 p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-text">
                          <span>{r.criterion}</span>
                          <span className="tabular-nums">
                            {r.score}/{r.max} ({pct}%)
                          </span>
                        </div>
                        <Progress
                          value={pct}
                          variant={pct >= 75 ? "success" : pct >= 50 ? "default" : "warning"}
                          className="h-2"
                        />
                        {r.note && <p className="text-[11px] text-text-muted">{r.note}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Interactive Answer Sheet */}
          <div className="rounded-[24px] border border-border bg-surface p-6 shadow-sm space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <FileEarmarkText className="h-4 w-4 text-primary" />
                <h3 className="font-display text-base font-bold text-text">
                  Answer Sheet ({filteredAnswers.length})
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-border bg-surface-2/70 p-1">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "correct", label: "Correct" },
                      { id: "incorrect", label: "Incorrect" },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAnswerFilter(f.id)}
                      className={cn(
                        "rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer",
                        answerFilter === f.id
                          ? "bg-surface text-text border border-border shadow-xs"
                          : "text-text-muted hover:text-text",
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <Button
                  variant="outline"
                  size="xs"
                  onClick={() =>
                    setExpandedKeys((prev) =>
                      prev.length === filteredAnswers.length
                        ? []
                        : filteredAnswers.map((_, i) => `ans-${i}`),
                    )
                  }
                  className="h-8 rounded-xl"
                >
                  {expandedKeys.length === filteredAnswers.length ? "Collapse all" : "Expand all"}
                </Button>
              </div>
            </div>

            {filteredAnswers.length === 0 ? (
              <p className="py-6 text-center text-xs text-text-muted">
                No questions match this filter.
              </p>
            ) : (
              <Accordion
                type="multiple"
                value={expandedKeys}
                onValueChange={setExpandedKeys}
                className="w-full"
              >
                {filteredAnswers.map((ans, idx) => {
                  const isRight = ans.verdict === "correct";
                  const cardId = `${selectedSummary?.id || "eval"}_q_${idx}`;
                  const isSaved = flashcards.some((c) => c.id === cardId);

                  return (
                    <AccordionItem key={idx} value={`ans-${idx}`}>
                      <AccordionTrigger className="text-left text-sm font-semibold">
                        <div className="flex items-center gap-2.5 pr-4 min-w-0 flex-1">
                          {isRight ? (
                            <CheckCircleFill className="h-4 w-4 text-success shrink-0" />
                          ) : (
                            <XCircleFill className="h-4 w-4 text-warning shrink-0" />
                          )}
                          <span className="line-clamp-1">{ans.q}</span>
                          <Badge
                            variant={isRight ? "success" : "warning"}
                            size="sm"
                            className="ml-auto shrink-0"
                          >
                            {ans.marks}
                          </Badge>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="space-y-3 text-xs pt-1">
                        <div className="rounded-xl bg-surface-2/60 p-3 space-y-1.5">
                          <p className="text-text">
                            <strong>Your response:</strong> {ans.student}
                          </p>
                          {ans.correctOption && !isRight && (
                            <p className="text-success font-semibold">
                              <strong>Correct answer:</strong> {ans.correctOption}
                            </p>
                          )}
                          {ans.feedback && (
                            <p className="text-text-muted">{ans.feedback}</p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          {ans.topic && (
                            <Badge variant="outline" size="sm">
                              {ans.topic}
                            </Badge>
                          )}
                          <Button
                            size="xs"
                            variant={isSaved ? "success" : "outline"}
                            onClick={() => toggleFlashcardSave(ans, idx)}
                            className="ml-auto h-8 rounded-xl gap-1.5"
                          >
                            {isSaved ? (
                              <BookmarkCheckFill className="h-3.5 w-3.5" />
                            ) : (
                              <Bookmark className="h-3.5 w-3.5" />
                            )}
                            <span>{isSaved ? "Saved to Flashcards" : "Add to flashcards"}</span>
                          </Button>
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
