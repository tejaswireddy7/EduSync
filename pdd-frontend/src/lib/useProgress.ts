import { useMemo } from "react";
import { useDashboardStore } from "./store";
import { clampXp } from "./xp-rules";

export const XP_PER_LEVEL = 5000;

/**
 * Single shared source of truth for user progress across top bar, sidebar,
 * Dashboard, Profile, Assessments, and Analytics.
 */
export function useProgress() {
  const store = useDashboardStore();

  return useMemo(() => {
    const xp = clampXp(store.user?.xp ?? 0);
    const level = Math.floor(xp / XP_PER_LEVEL) + 1;
    const xpInLevel = xp % XP_PER_LEVEL;
    const xpToNextLevel = XP_PER_LEVEL - xpInLevel;
    const streak = Math.max(0, store.user?.streak ?? 0);
    const coursesCompleted = Math.max(0, store.user?.coursesCompleted ?? 0);

    const hasEnoughCareerFitData = Boolean(
      store.careerFitDetails?.hasEnoughData || (store.user?.careerFitScore ?? 0) > 0,
    );
    const careerFitScore = hasEnoughCareerFitData
      ? store.careerFitDetails?.score ?? store.user?.careerFitScore ?? null
      : null;

    return {
      userId: store.user?.id || null,
      userName: store.user?.name || "Student",
      xp,
      level,
      xpInLevel,
      xpToNextLevel,
      streak,
      coursesCompleted,
      careerFitScore,
      hasEnoughCareerFitData,
      topSkills: store.careerFitDetails?.topSkills || [],
      xpTransactions: store.xpTransactions || [],
      isLoadingProfile: store.isLoadingProfile,
      isProfileHydrated: store.isProfileHydrated,
      profileSyncError: store.profileSyncError,
      refetchProgress: store.retrySyncProfile,
    };
  }, [
    store.user,
    store.careerFitDetails,
    store.xpTransactions,
    store.isLoadingProfile,
    store.isProfileHydrated,
    store.profileSyncError,
    store.retrySyncProfile,
  ]);
}

