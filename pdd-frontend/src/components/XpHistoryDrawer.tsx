import React from "react";
import {
  ArrowDownShort,
  ArrowUpShort,
  BriefcaseFill,
  ClockHistory,
  LightningChargeFill,
} from "react-bootstrap-icons";
import { useProgress, XP_PER_LEVEL } from "@/lib/useProgress";
import { formatCompactNumber, formatDateWithYear, formatRelativeTime, pluralize } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";

export function XpHistoryDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const {
    xp,
    level,
    xpInLevel,
    xpToNextLevel,
    careerFitScore,
    hasEnoughCareerFitData,
    topSkills,
    xpTransactions,
    refetchProgress,
  } = useProgress();

  const levelPct = Math.round((xpInLevel / XP_PER_LEVEL) * 100);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <Badge variant="subtle" size="sm">
              <LightningChargeFill className="h-3 w-3" />
              Level {level}
            </Badge>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => void refetchProgress()}
              className="text-xs"
            >
              Refresh
            </Button>
          </div>
          <DialogTitle>XP Ledger &amp; Career Readiness</DialogTitle>
          <DialogDescription>
            Every XP reward and capped overdue adjustment recorded for your account.
          </DialogDescription>
        </DialogHeader>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-primary/25 bg-primary/8 p-4 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Total Balance
            </span>
            <p className="font-display text-2xl font-extrabold text-text tabular-nums">
              {xp.toLocaleString()} XP{" "}
              <span className="text-xs font-medium text-text-muted">
                ({formatCompactNumber(xp)})
              </span>
            </p>
            <Progress value={levelPct} className="h-1.5" />
            <p className="text-[11px] text-text-muted">
              {xpToNextLevel.toLocaleString()} XP to Level {level + 1}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface-2/60 p-4 space-y-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-text-muted">
              <BriefcaseFill className="h-3 w-3 text-warning" />
              Career Fit Score
            </span>
            {hasEnoughCareerFitData && careerFitScore !== null ? (
              <>
                <p className="font-display text-2xl font-extrabold text-text tabular-nums">
                  {careerFitScore}%
                </p>
                {topSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {topSkills.slice(0, 3).map((s) => (
                      <Badge key={s.skill} variant="outline" size="sm">
                        {s.skill} · {s.bestPct}%
                      </Badge>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-1">
                <p className="font-display text-base font-bold text-text">Not enough data</p>
                <p className="text-[11px] text-text-muted">
                  Complete at least 1 graded assessment to unlock verified skill fit.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Transaction Ledger */}
        <div className="mt-2 flex-1 overflow-y-auto space-y-2 pr-1">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
              <ClockHistory className="h-3.5 w-3.5" />
              XP Transactions ({pluralize(xpTransactions.length, "entry", "entries")})
            </span>
          </div>

          {xpTransactions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface-2/40 p-6 text-center text-xs text-text-muted">
              No XP transactions recorded yet. Submit an assessment or complete a course module to record your first entry.
            </div>
          ) : (
            <div className="space-y-2">
              {xpTransactions.map((tx) => {
                const isPositive = tx.delta >= 0;
                return (
                  <div
                    key={tx.id || tx.ref_id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-text truncate">{tx.reason}</p>
                      <p className="text-[11px] text-text-muted">
                        {formatDateWithYear(tx.created_at)}
                        {formatRelativeTime(tx.created_at)
                          ? ` • ${formatRelativeTime(tx.created_at)}`
                          : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums shrink-0",
                        isPositive
                          ? "border-success/30 bg-success/12 text-success"
                          : "border-warning/30 bg-warning/12 text-warning",
                      )}
                    >
                      {isPositive ? (
                        <ArrowUpShort className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDownShort className="h-3.5 w-3.5" />
                      )}
                      {isPositive ? `+${tx.delta}` : tx.delta} XP
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

