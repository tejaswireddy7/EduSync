/**
 * Supabase Sync for Onboarding Survey Responses, Verified/Self User Skills,
 * Learning Plans, and Plan Items. Fails softly to local cache if migrations
 * haven't been run in a given environment yet.
 */
import { supabase } from "./supabase";
import {
  DEFAULT_ONBOARDING_ANSWERS,
  GeneratedLearningPlan,
  OnboardingAnswers,
} from "./onboarding-engine";
import {
  deleteAllOnboardingDataLocal,
  loadLearningPlanLocal,
  loadOnboardingDraft,
  saveLearningPlanLocal,
  saveOnboardingDraft,
} from "./onboarding-storage";

export async function syncOnboardingDraftToDB(
  userId: string,
  answers: OnboardingAnswers,
  completedAtIso?: string | null,
): Promise<void> {
  saveOnboardingDraft(userId, answers);
  if (!userId) return;
  try {
    await supabase.from("survey_responses").upsert(
      {
        user_id: userId,
        answers,
        version: answers.version || 1,
        completed_at: completedAtIso ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,version" },
    );
  } catch {
    // Soft fallback if migration table doesn't exist yet
  }
}

export async function loadOnboardingDraftWithRemote(
  userId: string | undefined,
): Promise<OnboardingAnswers> {
  const localDraft = loadOnboardingDraft(userId);
  if (!userId) return localDraft;

  try {
    const { data, error } = await supabase
      .from("survey_responses")
      .select("answers, updated_at")
      .eq("user_id", userId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!error && data?.answers) {
      const merged = {
        ...DEFAULT_ONBOARDING_ANSWERS,
        ...(data.answers as Partial<OnboardingAnswers>),
      };
      // Prefer whichever advanced further cleanly
      if (
        (merged.currentStepIndex || 0) >= (localDraft.currentStepIndex || 0) ||
        !localDraft.goalReason
      ) {
        saveOnboardingDraft(userId, merged);
        return merged;
      }
    }
  } catch {
    // Fallback to local
  }
  return localDraft;
}

export async function persistUserSkillsToDB(
  userId: string,
  answers: OnboardingAnswers,
): Promise<void> {
  if (!userId) return;
  const rows = Object.values(answers.skillLevels || {}).map((sk) => ({
    user_id: userId,
    skill_id: sk.skillId,
    level: sk.level,
    source: sk.source,
    updated_at: new Date().toISOString(),
  }));
  if (rows.length === 0) return;
  try {
    await supabase.from("user_skills").upsert(rows, { onConflict: "user_id,skill_id" });
  } catch {
    // Soft fallback
  }
}

export async function savePersonalizedPlanToDB(
  userId: string | undefined,
  plan: GeneratedLearningPlan,
): Promise<void> {
  saveLearningPlanLocal(userId, plan);
  if (!userId) return;

  try {
    const targetDateIso =
      plan.deadlineId !== "no_deadline" ? plan.projectedCompletionIso : null;

    const { data: insertedPlan, error: planErr } = await supabase
      .from("learning_plans")
      .insert({
        user_id: userId,
        target_role: plan.targetRole,
        status: plan.status,
        target_date: targetDateIso,
        hours_per_week: plan.hoursPerWeek,
        version: plan.version,
      })
      .select("id")
      .single();

    if (planErr || !insertedPlan?.id) return;

    if (plan.items.length > 0) {
      const itemsRows = plan.items.map((item) => ({
        plan_id: insertedPlan.id,
        course_id: item.courseId,
        course_title: item.courseTitle,
        milestone: item.milestone,
        order: item.order,
        start_date: item.startDateIso,
        end_date: item.endDateIso,
        reason: item.reason,
        status: item.status,
      }));
      await supabase.from("plan_items").insert(itemsRows);
    }
  } catch {
    // Soft fallback
  }
}

export async function loadActivePlanWithRemote(
  userId: string | undefined,
): Promise<GeneratedLearningPlan | null> {
  const localPlan = loadLearningPlanLocal(userId);
  if (localPlan) return localPlan;
  if (!userId) return null;

  try {
    const { data } = await supabase
      .from("learning_plans")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) return null;
    // Local structured schedule holds full UI shape; remote confirms status if local absent
    return null;
  } catch {
    return localPlan;
  }
}

export async function deleteAllOnboardingDataWithRemote(
  userId: string | undefined,
  email?: string,
): Promise<void> {
  deleteAllOnboardingDataLocal(userId, email);
  if (!userId) return;
  try {
    await Promise.allSettled([
      supabase.from("survey_responses").delete().eq("user_id", userId),
      supabase.from("user_skills").delete().eq("user_id", userId),
      supabase.from("learning_plans").delete().eq("user_id", userId),
    ]);
  } catch {
    // Best-effort cleanup
  }
}
