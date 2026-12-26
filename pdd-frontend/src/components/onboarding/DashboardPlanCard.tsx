import React, { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowRepeat,
  ArrowRight,
  CalendarEvent,
  CheckCircleFill,
  Compass,
  PlayFill,
  Sliders,
} from "react-bootstrap-icons";
import { useDashboardStore } from "@/lib/store";
import {
  buildPersonalizedLearningPlan,
  exportPlanToIcs,
  GeneratedLearningPlan,
} from "@/lib/onboarding-engine";
import {
  isOnboardingRemindLaterSet,
  loadLearningPlanLocal,
  loadOnboardingDraft,
  saveLearningPlanLocal,
  saveOnboardingDraft,
  setOnboardingRemindLater,
  updateTodaySessionStatusLocal,
} from "@/lib/onboarding-storage";
import { savePersonalizedPlanToDB } from "@/lib/onboarding-sync";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";

export function DashboardPlanCard() {
  const store = useDashboardStore();
  const navigate = useNavigate();
  const userId = store.user?.id;
  const userEmail = store.user?.email;

  const [plan, setPlan] = useState<GeneratedLearningPlan | null>(() =>
    loadLearningPlanLocal(userId),
  );
  const [remindLater, setRemindLater] = useState(() =>
    isOnboardingRemindLaterSet(userId),
  );

  // Refresh when user changes or one-time post-signup redirect triggers
  useEffect(() => {
    setPlan(loadLearningPlanLocal(userId));
    setRemindLater(isOnboardingRemindLaterSet(userId));
  }, [userId, store.surveyCompleted, store.lastSurveyDate]);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !userEmail ||
      store.isLoadingProfile
    ) {
      return;
    }
    const needsOnboarding =
      window.localStorage.getItem(`edusync_needs_onboarding_${userEmail}`) === "true";
    if (needsOnboarding && !remindLater && !loadLearningPlanLocal(userId)) {
      window.localStorage.removeItem(`edusync_needs_onboarding_${userEmail}`);
      navigate({ to: "/onboarding" });
    }
  }, [userEmail, userId, remindLater, store.isLoadingProfile, navigate]);

  const handleToggleSession = (sessionId: string, nextCompleted: boolean) => {
    const nextSchedule = updateTodaySessionStatusLocal(userId, sessionId, nextCompleted);
    setPlan((prev) => (prev ? { ...prev, weeklySchedule: nextSchedule } : prev));
    if (nextCompleted) {
      toast.success("Session completed");
    }
  };

  const handleSwitchLighterSchedule = async () => {
    if (!plan) return;
    const draft = loadOnboardingDraft(userId);
    const lighterHours = Math.max(2, Math.min(4, Math.floor(plan.hoursPerWeek / 2) || 3));
    const nextDraft = { ...draft, hoursPerWeek: lighterHours };
    saveOnboardingDraft(userId, nextDraft);
    const rebuilt = {
      ...buildPersonalizedLearningPlan(nextDraft),
      status: "active" as const,
    };
    saveLearningPlanLocal(userId, rebuilt);
    await savePersonalizedPlanToDB(userId, rebuilt);
    setPlan(rebuilt);
    toast.success("Schedule lightened", {
      description: `Adjusted to ${lighterHours} hrs/week with shorter blocks.`,
    });
  };

  if (remindLater && !plan) {
    const draft = loadOnboardingDraft(userId);
    return (
      <section className="mx-4 md:mx-6 mt-4 rounded-2xl border border-primary/30 bg-surface p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <Badge variant="subtle" size="sm">
            Build your pathway
          </Badge>
          <h3 className="font-display text-lg font-bold text-text">
            Ready to finish your personalised study plan?
          </h3>
          <p className="text-xs text-text-muted">
            {draft.targetRole
              ? `Pick up right where you left off for ${draft.targetRole}.`
              : "Takes about 3 minutes to match real catalog courses and weekly sessions to your goals."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setOnboardingRemindLater(userId, false);
              setRemindLater(false);
            }}
            className="rounded-xl text-xs"
          >
            Dismiss
          </Button>
          <Button
            onClick={() => navigate({ to: "/onboarding" })}
            className="rounded-xl gap-2 font-bold"
          >
            <Compass className="h-4 w-4" />
            <span>Resume setup</span>
          </Button>
        </div>
      </section>
    );
  }

  if (!plan) {
    return (
      <section className="mx-4 md:mx-6 mt-4 rounded-2xl border border-border bg-surface p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <h3 className="font-display text-base font-bold text-text">
            Personalise your learning plan
          </h3>
          <p className="text-xs text-text-muted">
            Map your target role, current skill comfort, and weekly hours into a step-by-step schedule.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => navigate({ to: "/onboarding" })}
          className="rounded-xl gap-2 font-semibold"
        >
          <Compass className="h-4 w-4 text-primary" />
          <span>Build my pathway</span>
        </Button>
      </section>
    );
  }

  const weekOneSessions = plan.weeklySchedule.filter((s) => s.weekNumber === 1);
  const completedWeekCount = weekOneSessions.filter((s) => s.completed).length;
  const completedCoursesCount = (store.enrolledCourses || []).filter((c) => c.progress >= 100).length;
  const planProgressPct =
    plan.items.length > 0
      ? Math.min(100, Math.round((completedWeekCount / Math.max(1, weekOneSessions.length)) * 100))
      : 0;
  const nextSession = weekOneSessions.find((s) => !s.completed) || weekOneSessions[0];
  const isBehind = weekOneSessions.length > 2 && completedWeekCount === 0 && completedCoursesCount === 0;

  return (
    <section className="mx-4 md:mx-6 mt-4 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant={plan.status === "paused" ? "subtle" : "default"} size="sm">
              {plan.status === "paused" ? "Paused plan" : "Active learning plan"}
            </Badge>
            <span className="text-xs font-medium text-text-muted">
              {plan.hoursPerWeek} hrs/week · {plan.projectedWeeks} weeks
            </span>
          </div>
          <h3 className="font-display text-lg font-bold text-text">
            {plan.summaryHeadline}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const ics = exportPlanToIcs(plan);
              const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "edusync-study-plan.ics";
              a.click();
              URL.revokeObjectURL(url);
              toast.success("Calendar downloaded");
            }}
            className="rounded-xl gap-1.5 text-xs"
          >
            <CalendarEvent className="h-3.5 w-3.5" />
            <span>.ics</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate({ to: "/onboarding", search: { retake: "1" } })}
            className="rounded-xl gap-1.5 text-xs"
          >
            <ArrowRepeat className="h-3.5 w-3.5" />
            <span>Adjust plan</span>
          </Button>
          {nextSession && (
            <Button
              size="sm"
              onClick={() =>
                navigate({
                  to: "/course-learn",
                  search: { course: nextSession.courseTitle },
                })
              }
              className="rounded-xl gap-1.5 text-xs font-bold"
            >
              <PlayFill className="h-3.5 w-3.5" />
              <span>Start next session</span>
            </Button>
          )}
        </div>
      </div>

      {/* Week Progress + Next Session Strip */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-2 rounded-xl border border-border bg-surface-2/40 p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-text">This week&apos;s sessions</span>
            <span className="text-primary tabular-nums">
              {completedWeekCount} of {weekOneSessions.length} done ({planProgressPct}%)
            </span>
          </div>
          <Progress value={planProgressPct} size="sm" />
          {nextSession && (
            <p className="text-[11px] text-text-muted pt-1">
              Up next: <strong className="text-text">{nextSession.courseTitle}</strong> ({nextSession.day} · {nextSession.timeOfDay}, {nextSession.durationMinutes}m)
            </p>
          )}
        </div>

        <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
          {weekOneSessions.map((sess) => (
            <button
              key={sess.id}
              type="button"
              onClick={() => handleToggleSession(sess.id, !sess.completed)}
              className={cn(
                "flex min-h-[44px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                sess.completed
                  ? "border-success/40 bg-success/12 text-success"
                  : "border-border bg-surface-2/40 text-text hover:border-primary/40",
              )}
            >
              <CheckCircleFill
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  sess.completed ? "text-success" : "text-border",
                )}
              />
              <span>
                {sess.day} · {sess.durationMinutes}m
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Adaptive non-guilt prompt when behind */}
      {isBehind && plan.hoursPerWeek > 3 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/50 px-3.5 py-2.5 text-xs">
          <span className="text-text-muted">
            Week looking busy? You can switch to a lighter schedule anytime with zero lost progress.
          </span>
          <Button
            size="xs"
            variant="outline"
            onClick={() => void handleSwitchLighterSchedule()}
            className="rounded-lg gap-1 bg-surface"
          >
            <Sliders className="h-3 w-3" />
            <span>Try lighter schedule</span>
          </Button>
        </div>
      )}
    </section>
  );
}
