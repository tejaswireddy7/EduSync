import { useState, useEffect } from "react";
import {
  getRecommendations,
  RecommendationOutput,
  SurveyAnswers,
  UserProfile,
} from "./recommender";
import { recommendationsApi, surveyApi } from "./api";
import { applyAccurateCourseDurations } from "./course-catalog";
import { supabase } from "./supabase";
import { toast } from "../components/ui/toast";
import {
  CareerFitDetails,
  clampXp,
  computeAssessmentRetakeXpDelta,
  computeCareerFitScore,
  computeCourseCompletionDelta,
  computeLatePenalty,
  computeScaledAssessmentXp,
  normalizeCourseLedgerRef,
  parseDeadlineWithYear,
  preserveProgressOnAuthTransition,
  XpTransaction,
} from "./xp-rules";
import { computeNextStreakOnLogin } from "./formatters";
import {
  LEGACY_THEME_STORAGE_KEY,
  THEME_STORAGE_KEY,
  THEMES,
  ThemeId,
  isValidThemeId,
  normalizeThemeId,
} from "./tokens";
import {
  fetchDBProfile,
  saveDBProfile,
  fetchDBCourses,
  fetchDBResources,
  fetchDBMilestones,
  fetchDBAssessments,
  updateDBAssessment,
  fetchDBRecommendations,
  saveDBCourseProgress,
  fetchDBUserEnrollments,
  enrollInDBCourse,
  saveDBRecommendations,
  fetchXpTransactions,
  recordXpTransaction,
  fetchAssessmentSubmissions,
} from "./supabase-db";

function parseDeadline(deadline: string): Date | null {
  return parseDeadlineWithYear(deadline);
}

async function getNextAssessmentTitle(
  userId: string,
  focusDomain: string,
  proficiency: string,
): Promise<string> {
  try {
    const assessments = await fetchDBAssessments(userId, focusDomain, proficiency);
    const nextAss = assessments.find((a) => a.status !== "submitted");
    if (nextAss) {
      return nextAss.title;
    }
  } catch (err) {
    console.warn("Failed to get dynamic next assessment title:", err);
  }
  return focusDomain === "Frontend"
    ? "React State & Styling Quiz"
    : focusDomain === "Backend"
      ? "Dockerized Server Setup Challenge"
      : focusDomain === "Mobile"
        ? "App Navigation & Screen Mapping"
        : "PyTorch Data Loading & Gradient descent";
}

export interface DashboardState {
  user: UserProfile | null;
  surveyCompleted: boolean;
  surveyAnswers: SurveyAnswers | null;
  lastSurveyDate: number | null; // Timestamp
  skippedResurveyAt: number | null; // Timestamp of skipped resurvey
  forceResurveyTriggered: boolean; // secret testing override flag
  submittedAssessmentId: string | null; // Tracks dynamic test submits
  token: string | null;
  recommendations: RecommendationOutput | null;
  suggestedCourses: any[];
  enrolledCourses: any[];
  isLoadingRecommendations: boolean;
  isLoadingProfile: boolean;
  lowDataMode: boolean;
  cachedMaterials: Array<{ title: string; url: string; cachedAt: number }>;
  appTheme: ThemeId | "light" | "dark";
  isRecoveringPassword: boolean;
  isProfileHydrated: boolean;
  profileSyncError: string | null;
  xpTransactions: XpTransaction[];
  careerFitDetails: CareerFitDetails;
}

// Default initial state
const DEFAULT_STATE: DashboardState = {
  user: null, // Start unauthenticated by default
  surveyCompleted: false,
  surveyAnswers: null,
  lastSurveyDate: null,
  skippedResurveyAt: null,
  forceResurveyTriggered: false,
  submittedAssessmentId: null,
  token: null,
  recommendations: null,
  suggestedCourses: [],
  enrolledCourses: [],
  isLoadingRecommendations: false,
  isLoadingProfile: true,
  lowDataMode: false,
  cachedMaterials: [],
  appTheme: "aurora",
  isRecoveringPassword: false,
  isProfileHydrated: false,
  profileSyncError: null,
  xpTransactions: [],
  careerFitDetails: { score: null, hasEnoughData: false, topSkills: [] },
};

// Internal store variables
let state: DashboardState = { ...DEFAULT_STATE };
let hasHydratedSession = false;

// Synchronously hydrate state if localStorage is available
if (typeof window !== "undefined" && window.localStorage) {
  const lastUserId = window.localStorage.getItem("last_logged_in_user_id");
  const savedToken = window.localStorage.getItem("supabase_session_token");
  const rawSavedTheme =
    window.localStorage.getItem(THEME_STORAGE_KEY) ||
    window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
  const initialTheme: ThemeId = rawSavedTheme
    ? normalizeThemeId(rawSavedTheme)
    : window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "midnight"
      : "aurora";
  state.appTheme = initialTheme;

  // Apply theme immediately
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    const def = THEMES[initialTheme];
    root.setAttribute("data-theme", initialTheme);
    if (def.isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.style.colorScheme = def.isDark ? "dark" : "light";
  }

  if (lastUserId && savedToken) {
    const savedProfile = window.localStorage.getItem(`user_profile_${lastUserId}`);
    if (savedProfile) {
      try {
        const parsedProfile = JSON.parse(savedProfile);
        state.user = {
          id: lastUserId,
          name: parsedProfile.name || "Student",
          email: parsedProfile.email || "",
          registeredAt: parsedProfile.created_at
            ? new Date(parsedProfile.created_at).getTime()
            : Date.now(),
          streak: parsedProfile.streak ?? 1,
          coursesCompleted: parsedProfile.courses_completed ?? 0,
          careerFitScore: parsedProfile.career_fit_score ?? 0,
          xp: parsedProfile.xp ?? 0,
        };
        state.token = savedToken;
        state.surveyCompleted =
          window.localStorage.getItem(`survey_completed_${parsedProfile.email}`) === "true";
        state.isLoadingProfile = false;

        const savedAnswers = window.localStorage.getItem(`survey_answers_${parsedProfile.email}`);
        if (savedAnswers) {
          state.surveyAnswers = JSON.parse(savedAnswers);
        }

        const savedEnrolled = window.localStorage.getItem(`enrolled_courses_${lastUserId}`);
        if (savedEnrolled) {
          state.enrolledCourses = applyAccurateCourseDurations(JSON.parse(savedEnrolled));
        }

        const savedSuggested = window.localStorage.getItem(`suggested_courses_${lastUserId}`);
        if (savedSuggested) {
          state.suggestedCourses = applyAccurateCourseDurations(JSON.parse(savedSuggested));
        }

        const savedRecs = window.localStorage.getItem(`recommendations_${lastUserId}`);
        if (savedRecs) {
          try {
            const parsedRecs = JSON.parse(savedRecs);
            if (parsedRecs?.courses) {
              parsedRecs.courses = applyAccurateCourseDurations(parsedRecs.courses);
            }
            state.recommendations = parsedRecs;
          } catch (e) { }
        }
      } catch (e) { }
    }
  }
}

const listeners = new Set<() => void>();

// Centralized state updater
function updateState(
  updater: Partial<DashboardState> | ((prev: DashboardState) => Partial<DashboardState>),
) {
  const next = typeof updater === "function" ? updater(state) : updater;
  state = { ...state, ...next };

  if (typeof window !== "undefined" && window.localStorage && state.user?.id) {
    if (next.recommendations) {
      window.localStorage.setItem(
        `recommendations_${state.user.id}`,
        JSON.stringify(next.recommendations),
      );
    }
  }

  // Notify all listeners to trigger React updates
  listeners.forEach((l) => l());
}

// Reactive store hook
export function useDashboardStore() {
  const [current, setCurrent] = useState<DashboardState>(state);

  useEffect(() => {
    // Hydrate local cache and low data settings ONCE per session (not per component mount)
    if (!hasHydratedSession && typeof window !== "undefined" && window.localStorage) {
      hasHydratedSession = true;
      const cached = window.localStorage.getItem("cached_materials");
      const mode = window.localStorage.getItem("low_data_mode");

      let hydratedUser = null;
      let hydratedToken = null;
      let hydratedSurveyCompleted = false;
      let hydratedSurveyAnswers = null;
      let hydratedEnrolled: any[] = [];
      let hydratedSuggested: any[] = [];
      let hydratedRecs = null;

      const lastUserId = window.localStorage.getItem("last_logged_in_user_id");
      const savedToken = window.localStorage.getItem("supabase_session_token");
      if (lastUserId && savedToken) {
        const savedProfile = window.localStorage.getItem(`user_profile_${lastUserId}`);
        if (savedProfile) {
          try {
            const parsedProfile = JSON.parse(savedProfile);
            hydratedUser = {
              id: lastUserId,
              name: parsedProfile.name || "Student",
              email: parsedProfile.email || "",
              registeredAt: parsedProfile.created_at
                ? new Date(parsedProfile.created_at).getTime()
                : Date.now(),
              streak: parsedProfile.streak ?? 1,
              coursesCompleted: parsedProfile.courses_completed ?? 0,
              careerFitScore: parsedProfile.career_fit_score ?? 0,
              xp: clampXp(parsedProfile.xp ?? 0),
            };
            hydratedToken = savedToken;
            hydratedSurveyCompleted =
              window.localStorage.getItem(`survey_completed_${parsedProfile.email}`) === "true";

            const savedAnswers = window.localStorage.getItem(
              `survey_answers_${parsedProfile.email}`,
            );
            if (savedAnswers) {
              hydratedSurveyAnswers = JSON.parse(savedAnswers);
            }
          } catch (e) { }
        }

        const savedEnrolled = window.localStorage.getItem(`enrolled_courses_${lastUserId}`);
        if (savedEnrolled) {
          try {
            hydratedEnrolled = applyAccurateCourseDurations(JSON.parse(savedEnrolled));
          } catch (e) { }
        }

        const savedSuggested = window.localStorage.getItem(`suggested_courses_${lastUserId}`);
        if (savedSuggested) {
          try {
            hydratedSuggested = applyAccurateCourseDurations(JSON.parse(savedSuggested));
          } catch (e) { }
        }

        const savedRecs = window.localStorage.getItem(`recommendations_${lastUserId}`);
        if (savedRecs) {
          try {
            const parsedRecs = JSON.parse(savedRecs);
            if (parsedRecs?.courses) {
              parsedRecs.courses = applyAccurateCourseDurations(parsedRecs.courses);
            }
            hydratedRecs = parsedRecs;
          } catch (e) { }
        }
      }

      const hydratedTheme = normalizeThemeId(
        window.localStorage.getItem(THEME_STORAGE_KEY) ||
        window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY) ||
        (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "midnight" : "aurora"),
      );

      updateState({
        lowDataMode: mode === "true",
        cachedMaterials: cached ? JSON.parse(cached) : [],
        appTheme: hydratedTheme,
        enrolledCourses: hydratedEnrolled.length > 0 ? hydratedEnrolled : state.enrolledCourses,
        suggestedCourses: hydratedSuggested.length > 0 ? hydratedSuggested : state.suggestedCourses,
        ...(hydratedRecs ? { recommendations: hydratedRecs } : {}),
        ...(hydratedUser && !state.isProfileHydrated
          ? {
            user: preserveProgressOnAuthTransition(
              state.user,
              {
                id: hydratedUser.id,
                name: hydratedUser.name,
                email: hydratedUser.email,
                registeredAt: hydratedUser.registeredAt,
              },
              {
                streak: hydratedUser.streak,
                coursesCompleted: hydratedUser.coursesCompleted,
                careerFitScore: hydratedUser.careerFitScore,
                xp: hydratedUser.xp,
                registeredAt: hydratedUser.registeredAt,
              },
            ),
            token: hydratedToken,
            surveyCompleted: hydratedSurveyCompleted,
            surveyAnswers: hydratedSurveyAnswers,
            isLoadingProfile: false,
          }
          : {}),
      });
    }

    const listener = () => setCurrent(state);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const recommendedCourses = current.recommendations?.courses || [];
  const allCoursesCompleted =
    recommendedCourses.length > 0 && recommendedCourses.every((c) => c.progress === 100);

  const isResurveyDue =
    current.surveyCompleted && (current.forceResurveyTriggered || allCoursesCompleted);

  const applyLateAssessmentXPCheck = async () => {
    const prevUser = state.user;
    if (!prevUser) return;

    const sessionData = await supabase.auth.getSession();
    const session = sessionData.data.session;
    const userId = session?.user?.id;
    if (!userId) return;

    try {
      const assessments = await fetchDBAssessments(
        userId,
        state.surveyAnswers?.focusDomain || "Mobile",
        state.surveyAnswers?.proficiency || "Beginner",
      );
      const now = new Date();
      let xpDeducted = 0;

      const updatedAssessments = await Promise.all(
        assessments.map(async (ass) => {
          const dueDateStr =
            ass.due_date || (ass.deadline ? parseDeadline(ass.deadline)?.toISOString() : null);
          if (ass.status !== "submitted" && dueDateStr) {
            const dueDate = new Date(dueDateStr);
            if (now > dueDate) {
              const lastPenalized = ass.last_penalized_at
                ? new Date(ass.last_penalized_at)
                : dueDate;
              if (dueDate && !Number.isNaN(dueDate.getTime()) && now > dueDate) {
                const lastPenalized = ass.last_penalized_at
                  ? new Date(ass.last_penalized_at)
                  : null;
                const penaltyRes = computeLatePenalty({
                  baseReward: 800,
                  dueDate,
                  now,
                  lastPenalizedAt: lastPenalized,
                  currentXp: clampXp((prevUser.xp || 0) - xpDeducted),
                });

                if (penaltyRes.deductedXp > 0 && penaltyRes.nextLastPenalizedAt) {
                  xpDeducted += penaltyRes.deductedXp;
                  await updateDBAssessment(userId, ass.id, {
                    start_date:
                      ass.start_date ||
                      new Date(dueDate.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString(),
                    due_date: dueDateStr,
                    last_penalized_at: penaltyRes.nextLastPenalizedAt,
                  });

                  return {
                    ...ass,
                    start_date:
                      ass.start_date ||
                      new Date(dueDate.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString(),
                    due_date: dueDateStr,
                    last_penalized_at: penaltyRes.nextLastPenalizedAt,
                  };
                }
              }
            } else if (!ass.due_date) {
              await updateDBAssessment(userId, ass.id, {
                start_date:
                  ass.start_date ||
                  new Date(dueDate.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString(),
                due_date: dueDateStr,
                last_penalized_at: ass.last_penalized_at || dueDateStr,
              });
            }
          }
          return ass;
        }),
      );

      if (xpDeducted > 0) {
        const nextXp = clampXp((prevUser.xp || 0) - xpDeducted);
        const nextUser = { ...prevUser, xp: nextXp };

        updateState({ user: nextUser });

        if (typeof window !== "undefined" && window.localStorage) {
          const saved = window.localStorage.getItem(`user_profile_${userId}`);
          const profile = saved ? JSON.parse(saved) : {};
          profile.xp = nextXp;
          window.localStorage.setItem(`user_profile_${userId}`, JSON.stringify(profile));
        }

        await saveDBProfile(userId, {
          name: nextUser.name,
          email: nextUser.email,
          focusDomain: state.surveyAnswers?.focusDomain || "Mobile",
          proficiency: state.surveyAnswers?.proficiency || "Beginner",
          learningHours: state.surveyAnswers?.learningHours || 5,
          streak: nextUser.streak ?? 0,
          coursesCompleted: nextUser.coursesCompleted ?? 0,
          careerFitScore: nextUser.careerFitScore ?? 0,
          xp: nextXp,
        });

        const todayStr = new Date().toISOString().slice(0, 10);
        const penTx = await recordXpTransaction(userId, {
          delta: -xpDeducted,
          reason: "Overdue assessment penalty (capped at 50%)",
          ref_id: `penalty:batch:${todayStr}`,
        });
        if (penTx) {
          updateState({ xpTransactions: [penTx, ...state.xpTransactions] });
        }

        toast.warning(
          `Overdue assessment notice: -${xpDeducted} XP applied (capped at 50% of reward).`,
          {
            description: "Complete overdue items anytime to recover momentum.",
          },
        );
      }
    } catch (err) {
      console.warn("Failed to check late assessments XP penalty:", err);
    }
  };

  return {
    ...current,
    isResurveyDue,
    applyLateAssessmentXPCheck,

    retrySyncProfile: async () => {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (session?.user) {
        const userId = session.user.id;
        const userEmail = session.user.email || "";
        const userName =
          session.user.user_metadata?.full_name ||
          state.user?.name ||
          userEmail.split("@")[0] ||
          "Student";
        await syncProfile(userId, userEmail, userName, session);
      }
    },

    // Action methods
    setAuth: (user: any, token: string) => {
      const userId = user.id || user.uid;
      const userEmail = user.email;
      const userName = user.name || userEmail?.split("@")[0];

      let cachedProfile: any = null;
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem("last_logged_in_user_id", userId);
        window.localStorage.setItem("supabase_session_token", token);
        const saved = window.localStorage.getItem(`user_profile_${userId}`);
        if (saved) {
          try {
            cachedProfile = JSON.parse(saved);
          } catch (e) { }
        }
      }

      updateState({
        user: preserveProgressOnAuthTransition(
          state.user,
          { id: userId, name: userName, email: userEmail },
          user,
          cachedProfile,
        ),
        token,
        isRecoveringPassword: false,
        isProfileHydrated: false,
        profileSyncError: null,
      });

      // Hydrate profile details asynchronously
      supabase.auth.getSession().then(({ data }) => {
        const session = data.session || {
          access_token: token,
          user: {
            id: userId,
            email: userEmail,
            created_at: new Date().toISOString(),
          },
        };
        syncProfile(userId, userEmail, userName, session);
      });
    },

    setRecoveringPassword: (val: boolean) => {
      updateState({ isRecoveringPassword: val });
    },

    enrollInCourse: async (courseIdOrTitle: number | string) => {
      try {
        const sessionData = await supabase.auth.getSession();
        const session = sessionData.data.session;
        if (session?.user) {
          let targetId: number | null = null;
          if (typeof courseIdOrTitle === "number") {
            targetId = courseIdOrTitle;
          } else {
            // Find course ID by title
            const { data } = await supabase
              .from("courses")
              .select("id")
              .eq("title", courseIdOrTitle)
              .maybeSingle();
            if (data) {
              targetId = data.id;
            }
          }

          if (targetId) {
            await enrollInDBCourse(session.user.id, targetId);
          }

          const answers = state.surveyAnswers;
          if (answers) {
            const courses = await fetchDBCourses(answers.focusDomain, answers.proficiency);

            let coursesWithProgress = courses;
            if (typeof window !== "undefined" && window.localStorage) {
              const email = state.user?.email || "guest";
              const savedProgress = window.localStorage.getItem(`courses_progress_${email}`);
              if (savedProgress) {
                try {
                  const progressMap = JSON.parse(savedProgress);
                  coursesWithProgress = courses.map((c) => ({
                    ...c,
                    progress:
                      progressMap[c.title] !== undefined ? progressMap[c.title] : c.progress,
                  }));
                } catch (e) { }
              }
            }

            const enrollments = await fetchDBUserEnrollments(session.user.id);
            const enrolledTitles = new Set<string>();
            const progressMap: Record<number, number> = {};

            enrollments.forEach((e) => {
              if (e.courses && e.courses.title) {
                enrolledTitles.add(e.courses.title.toLowerCase());
              }
              progressMap[e.course_id] = e.progress;
            });

            const enrolled: any[] = [];
            const suggested: any[] = [];

            coursesWithProgress.forEach((c) => {
              const isEnrolled =
                enrolledTitles.has(c.title.toLowerCase()) ||
                (c.id !== undefined ? progressMap[c.id] !== undefined : false);

              if (isEnrolled) {
                enrolled.push({
                  ...c,
                  progress:
                    c.id !== undefined && progressMap[c.id] !== undefined
                      ? progressMap[c.id]
                      : c.progress || 0,
                });
              } else {
                suggested.push(c);
              }
            });

            const completedCount = enrolled.filter((c) => c.progress === 100).length;
            if (state.user) {
              updateState({
                enrolledCourses: enrolled,
                suggestedCourses: suggested,
                user: {
                  ...state.user,
                  coursesCompleted: completedCount,
                },
              });
            } else {
              updateState({ enrolledCourses: enrolled, suggestedCourses: suggested });
            }

            if (typeof window !== "undefined" && window.localStorage && session.user.id) {
              window.localStorage.setItem(
                `enrolled_courses_${session.user.id}`,
                JSON.stringify(enrolled),
              );
              window.localStorage.setItem(
                `suggested_courses_${session.user.id}`,
                JSON.stringify(suggested),
              );
            }
          }
        } else {
          const target = state.suggestedCourses.find((c) =>
            typeof courseIdOrTitle === "number"
              ? c.id === courseIdOrTitle
              : c.title.toLowerCase() === courseIdOrTitle.toLowerCase(),
          );
          if (target) {
            const updatedSuggested = state.suggestedCourses.filter((c) =>
              typeof courseIdOrTitle === "number"
                ? c.id !== courseIdOrTitle
                : c.title.toLowerCase() !== courseIdOrTitle.toLowerCase(),
            );
            const updatedEnrolled = [...state.enrolledCourses, { ...target, progress: 0 }];
            updateState({ enrolledCourses: updatedEnrolled, suggestedCourses: updatedSuggested });
          }
        }
      } catch (err) {
        console.warn("Failed to enroll in course:", err);
      }
    },

    unenrollFromCourse: async (courseIdOrTitle: number | string) => {
      try {
        const sessionData = await supabase.auth.getSession();
        const session = sessionData.data.session;
        if (session?.user) {
          let targetId: number | null = null;
          let courseTitle: string | null = null;

          if (typeof courseIdOrTitle === "number") {
            targetId = courseIdOrTitle;
            const foundCourse =
              state.enrolledCourses.find((c) => c.id === targetId) ||
              state.suggestedCourses.find((c) => c.id === targetId);
            if (foundCourse) {
              courseTitle = foundCourse.title;
            }
          } else {
            courseTitle = courseIdOrTitle;
            // 1. Try to find the ID from local store state first (fast & case-insensitive)
            const foundCourse =
              state.enrolledCourses.find(
                (c) => c.title.toLowerCase() === courseIdOrTitle.toLowerCase(),
              ) ||
              state.suggestedCourses.find(
                (c) => c.title.toLowerCase() === courseIdOrTitle.toLowerCase(),
              );

            if (foundCourse && foundCourse.id !== undefined) {
              targetId = foundCourse.id;
            } else {
              // 2. Fallback to querying the database
              const { data } = await supabase
                .from("courses")
                .select("id")
                .ilike("title", courseIdOrTitle)
                .maybeSingle();
              if (data) {
                targetId = data.id;
              }
            }
          }

          if (targetId) {
            await supabase
              .from("user_enrollments")
              .delete()
              .eq("user_id", session.user.id)
              .eq("course_id", targetId);

            // Proactively delete any associated assessments for this course by ID pattern
            await supabase
              .from("assessments")
              .delete()
              .eq("user_id", session.user.id)
              .like("id", `course_${targetId}_%`);
          }

          // Proactively delete any associated assessments by course title (subject) to be absolutely sure
          if (courseTitle) {
            await supabase
              .from("assessments")
              .delete()
              .eq("user_id", session.user.id)
              .eq("subject", courseTitle);
          }

          // Clean up local storage cache for assessments as well
          if (typeof window !== "undefined" && window.localStorage) {
            const keys = Object.keys(window.localStorage);
            keys.forEach((key) => {
              if (key.startsWith(`assessments_${session.user.id}_`)) {
                try {
                  const cachedData = JSON.parse(window.localStorage.getItem(key) || "[]");
                  const filteredData = cachedData.filter((ass: any) => {
                    const isStaleId = targetId ? ass.id.startsWith(`course_${targetId}_`) : false;
                    const isStaleSubject = courseTitle
                      ? ass.subject && ass.subject.toLowerCase() === courseTitle.toLowerCase()
                      : false;
                    return !isStaleId && !isStaleSubject;
                  });
                  window.localStorage.setItem(key, JSON.stringify(filteredData));
                } catch (e) {
                  console.error("Failed to clean up assessments cache for key", key, e);
                }
              }
            });
          }

          const answers = state.surveyAnswers;
          if (answers) {
            const courses = await fetchDBCourses(answers.focusDomain, answers.proficiency);

            let coursesWithProgress = courses;
            if (typeof window !== "undefined" && window.localStorage) {
              const email = state.user?.email || "guest";
              const savedProgress = window.localStorage.getItem(`courses_progress_${email}`);
              if (savedProgress) {
                try {
                  const progressMap = JSON.parse(savedProgress);
                  coursesWithProgress = courses.map((c) => ({
                    ...c,
                    progress:
                      progressMap[c.title] !== undefined ? progressMap[c.title] : c.progress,
                  }));
                } catch (e) { }
              }
            }

            const enrollments = await fetchDBUserEnrollments(session.user.id);
            const enrolledTitles = new Set<string>();
            const progressMap: Record<number, number> = {};

            enrollments.forEach((e) => {
              if (e.courses && e.courses.title) {
                enrolledTitles.add(e.courses.title.toLowerCase());
              }
              progressMap[e.course_id] = e.progress;
            });

            const enrolled: any[] = [];
            const suggested: any[] = [];

            coursesWithProgress.forEach((c) => {
              const isEnrolled =
                enrolledTitles.has(c.title.toLowerCase()) ||
                (c.id !== undefined ? progressMap[c.id] !== undefined : false);

              if (isEnrolled) {
                enrolled.push({
                  ...c,
                  progress:
                    c.id !== undefined && progressMap[c.id] !== undefined
                      ? progressMap[c.id]
                      : c.progress || 0,
                });
              } else {
                suggested.push(c);
              }
            });

            const completedCount = enrolled.filter((c) => c.progress === 100).length;
            if (state.user) {
              updateState({
                enrolledCourses: enrolled,
                suggestedCourses: suggested,
                user: {
                  ...state.user,
                  coursesCompleted: completedCount,
                },
              });
            } else {
              updateState({ enrolledCourses: enrolled, suggestedCourses: suggested });
            }

            if (typeof window !== "undefined" && window.localStorage && session.user.id) {
              window.localStorage.setItem(
                `enrolled_courses_${session.user.id}`,
                JSON.stringify(enrolled),
              );
              window.localStorage.setItem(
                `suggested_courses_${session.user.id}`,
                JSON.stringify(suggested),
              );
            }
          } else {
            // Fallback if survey answers are not available in authenticated session
            const target = state.enrolledCourses.find((c) =>
              typeof courseIdOrTitle === "number"
                ? c.id === courseIdOrTitle
                : c.title.toLowerCase() === courseIdOrTitle.toLowerCase(),
            );
            if (target) {
              const updatedEnrolled = state.enrolledCourses.filter((c) =>
                typeof courseIdOrTitle === "number"
                  ? c.id !== courseIdOrTitle
                  : c.title.toLowerCase() !== courseIdOrTitle.toLowerCase(),
              );
              const updatedSuggested = [...state.suggestedCourses, target];
              updateState({ enrolledCourses: updatedEnrolled, suggestedCourses: updatedSuggested });

              if (typeof window !== "undefined" && window.localStorage) {
                window.localStorage.setItem(
                  `enrolled_courses_${session.user.id}`,
                  JSON.stringify(updatedEnrolled),
                );
                window.localStorage.setItem(
                  `suggested_courses_${session.user.id}`,
                  JSON.stringify(updatedSuggested),
                );
              }
            }
          }
        } else {
          const target = state.enrolledCourses.find((c) =>
            typeof courseIdOrTitle === "number"
              ? c.id === courseIdOrTitle
              : c.title.toLowerCase() === courseIdOrTitle.toLowerCase(),
          );
          if (target) {
            const updatedEnrolled = state.enrolledCourses.filter((c) =>
              typeof courseIdOrTitle === "number"
                ? c.id !== courseIdOrTitle
                : c.title.toLowerCase() !== courseIdOrTitle.toLowerCase(),
            );
            const updatedSuggested = [...state.suggestedCourses, target];
            updateState({ enrolledCourses: updatedEnrolled, suggestedCourses: updatedSuggested });
          }
        }
      } catch (err) {
        console.warn("Failed to unenroll from course:", err);
      }
    },

    fetchRecommendations: async () => {
      // Phase 0 hotfix: never deduct late assessment XP from fetchRecommendations/polling
      const answers = state.surveyAnswers;
      updateState({ isLoadingRecommendations: true });

      const overlayProgress = (coursesList: any[]) => {
        const normalizedCourses = applyAccurateCourseDurations(coursesList);
        if (typeof window !== "undefined" && window.localStorage) {
          const email = state.user?.email || "guest";
          const savedProgress = window.localStorage.getItem(`courses_progress_${email}`);
          if (savedProgress) {
            try {
              const progressMap = JSON.parse(savedProgress);
              return normalizedCourses.map((c) => ({
                ...c,
                progress: progressMap[c.title] !== undefined ? progressMap[c.title] : c.progress,
              }));
            } catch (e) { }
          }
        }
        return normalizedCourses;
      };

      const sessionData = await supabase.auth.getSession();
      const session = sessionData.data.session;
      const userId = session?.user?.id;

      const partitionAndSetCourses = async (allCourses: any[], currentUserId?: string) => {
        let enrolled: any[] = [];
        let suggested: any[] = [];

        if (!currentUserId) {
          // Guest mode: all suggested
          enrolled = [];
          suggested = allCourses;
        } else {
          try {
            const enrollments = await fetchDBUserEnrollments(currentUserId);
            const enrolledTitles = new Set<string>();
            const progressMap: Record<number, number> = {};

            enrollments.forEach((e) => {
              if (e.courses && e.courses.title) {
                enrolledTitles.add(e.courses.title.toLowerCase());
              }
              progressMap[e.course_id] = e.progress;
            });

            allCourses.forEach((c) => {
              const isEnrolled =
                enrolledTitles.has(c.title.toLowerCase()) ||
                (c.id !== undefined ? progressMap[c.id] !== undefined : false);

              if (isEnrolled) {
                enrolled.push({
                  ...c,
                  progress:
                    c.id !== undefined && progressMap[c.id] !== undefined
                      ? progressMap[c.id]
                      : c.progress || 0,
                });
              } else {
                suggested.push(c);
              }
            });
          } catch (e) {
            console.warn("Error partitioning courses:", e);
            enrolled = [];
            suggested = allCourses;
          }
        }

        const completedCount = enrolled.filter((c) => c.progress === 100).length;
        if (state.user) {
          updateState({
            enrolledCourses: enrolled,
            suggestedCourses: suggested,
            user: {
              ...state.user,
              coursesCompleted: completedCount,
            },
          });
        } else {
          updateState({ enrolledCourses: enrolled, suggestedCourses: suggested });
        }

        if (currentUserId && typeof window !== "undefined" && window.localStorage) {
          window.localStorage.setItem(
            `enrolled_courses_${currentUserId}`,
            JSON.stringify(enrolled),
          );
          window.localStorage.setItem(
            `suggested_courses_${currentUserId}`,
            JSON.stringify(suggested),
          );
        }
      };

      try {
        if (userId) {
          const dbRec = await fetchDBRecommendations(userId);
          if (dbRec && dbRec.courses && dbRec.courses.length > 0) {
            const firstCourse = dbRec.courses[0];
            const isMatching =
              !answers ||
              !firstCourse ||
              firstCourse.subject.toLowerCase() === answers.focusDomain.toLowerCase();

            if (isMatching) {
              const coursesWithProgress = overlayProgress(dbRec.courses);
              await partitionAndSetCourses(coursesWithProgress, userId);
              updateState({
                recommendations: {
                  courses: coursesWithProgress,
                  resources: dbRec.resources,
                  milestones: dbRec.milestones,
                  weeklyHoursTarget:
                    dbRec.weeklyHoursTarget || (answers ? answers.learningHours : 5),
                  nextAssessment: dbRec.nextAssessment,
                },
                isLoadingRecommendations: false,
              });
              return;
            }
          }
        }
      } catch (e) {
        console.warn("Failed to fetch user-specific recommendations from DB:", e);
      }

      if (answers) {
        updateState({ isLoadingRecommendations: true });
        try {
          const [courses, resources, milestones, nextAssessment] = await Promise.all([
            fetchDBCourses(answers.focusDomain, answers.proficiency),
            fetchDBResources(answers.focusDomain, answers.proficiency),
            fetchDBMilestones(answers.focusDomain, answers.proficiency),
            userId
              ? getNextAssessmentTitle(userId, answers.focusDomain, answers.proficiency)
              : Promise.resolve(
                answers.focusDomain === "Frontend"
                  ? "React State & Styling Quiz"
                  : answers.focusDomain === "Backend"
                    ? "Dockerized Server Setup Challenge"
                    : answers.focusDomain === "Mobile"
                      ? "App Navigation & Screen Mapping"
                      : "PyTorch Data Loading & Gradient descent",
              ),
          ]);

          const coursesWithProgress = overlayProgress(courses);
          await partitionAndSetCourses(coursesWithProgress, userId);
          updateState({
            recommendations: {
              courses: coursesWithProgress,
              resources: resources.map((r) => ({
                title: r.title,
                type: r.type,
                duration: "15 min",
              })),
              milestones,
              weeklyHoursTarget: answers.learningHours,
              nextAssessment,
            },
            isLoadingRecommendations: false,
          });
          return;
        } catch (e) {
          console.warn("Supabase fetch recommendations failed, trying backend/local:", e);
        }
      }

      if (!current.token) return;
      updateState({ isLoadingRecommendations: true });
      try {
        const { data, error } = await recommendationsApi.getRecommendations(current.token);
        let recData = data?.data || data;

        if (recData?.recommendations === null || recData?.message) {
          recData = null;
        }

        if (recData && !error) {
          if (recData.courses) {
            recData.courses = overlayProgress(recData.courses);
            await partitionAndSetCourses(recData.courses, userId);
          }
          updateState({ recommendations: recData, isLoadingRecommendations: false });
          return;
        }
      } catch (e) {
        console.warn("Backend recommendations fetch failed, falling back to local:", e);
      }

      // Local fallback
      if (state.surveyCompleted && state.surveyAnswers) {
        const localRecs = getRecommendations(
          state.surveyAnswers.focusDomain,
          state.surveyAnswers.proficiency,
          state.surveyAnswers.learningHours,
          [],
          state.surveyAnswers.targetLearningGoal,
        );
        const coursesWithProgress = overlayProgress(localRecs.courses);
        await partitionAndSetCourses(coursesWithProgress, userId);
        updateState({ recommendations: localRecs, isLoadingRecommendations: false });
      } else {
        updateState({ recommendations: null, isLoadingRecommendations: false });
      }
    },

    submitSurvey: async (answers: SurveyAnswers) => {
      updateState({
        surveyCompleted: true,
        surveyAnswers: answers,
        lastSurveyDate: Date.now(),
        forceResurveyTriggered: false,
      });

      if (typeof window !== "undefined" && window.localStorage) {
        const email = state.user?.email || "guest";
        window.localStorage.setItem(`survey_completed_${email}`, "true");
        window.localStorage.setItem(`survey_answers_${email}`, JSON.stringify(answers));
      }

      // Persist survey details to Supabase if authenticated
      const sessionData = await supabase.auth.getSession();
      const session = sessionData.data.session;
      if (session && session.user) {
        await saveDBProfile(session.user.id, {
          name: state.user?.name || session.user.email?.split("@")[0],
          email: session.user.email || "",
          focusDomain: answers.focusDomain,
          proficiency: answers.proficiency,
          learningHours: answers.learningHours,
          streak: state.user?.streak ?? 0,
          coursesCompleted: state.user?.coursesCompleted ?? 0,
          careerFitScore: state.user?.careerFitScore ?? 0,
          xp: state.user?.xp ?? 0,
          lastSurveyDate: Date.now(),
        });

        // Save local cache backup as well
        if (typeof window !== "undefined" && window.localStorage) {
          const profileKey = `user_profile_${session.user.id}`;
          const saved = window.localStorage.getItem(profileKey);
          const cached = saved ? JSON.parse(saved) : {};
          window.localStorage.setItem(
            profileKey,
            JSON.stringify({
              ...cached,
              name: state.user?.name || session.user.email?.split("@")[0],
              email: session.user.email || "",
              focus_domain: answers.focusDomain,
              proficiency: answers.proficiency,
              learning_hours: answers.learningHours,
              last_survey_date: new Date(Date.now()).toISOString(),
            }),
          );
        }
      }

      // Attempt to load recommendations dynamically from database
      updateState({ isLoadingRecommendations: true });
      try {
        const sessionData = await supabase.auth.getSession();
        const session = sessionData.data.session;

        const [courses, resources, milestones, nextAssessment] = await Promise.all([
          fetchDBCourses(answers.focusDomain, answers.proficiency),
          fetchDBResources(answers.focusDomain, answers.proficiency),
          fetchDBMilestones(answers.focusDomain, answers.proficiency),
          session?.user
            ? getNextAssessmentTitle(session.user.id, answers.focusDomain, answers.proficiency)
            : Promise.resolve(
              answers.focusDomain === "Frontend"
                ? "React State & Styling Quiz"
                : answers.focusDomain === "Backend"
                  ? "Dockerized Server Setup Challenge"
                  : answers.focusDomain === "Mobile"
                    ? "App Navigation & Screen Mapping"
                    : "PyTorch Data Loading & Gradient descent",
            ),
        ]);

        const overlayProgress = (coursesList: any[]) => {
          if (typeof window !== "undefined" && window.localStorage) {
            const email = state.user?.email || "guest";
            const savedProgress = window.localStorage.getItem(`courses_progress_${email}`);
            if (savedProgress) {
              try {
                const progressMap = JSON.parse(savedProgress);
                return coursesList.map((c) => ({
                  ...c,
                  progress: progressMap[c.title] !== undefined ? progressMap[c.title] : c.progress,
                }));
              } catch (e) { }
            }
          }
          return coursesList;
        };

        const coursesWithProgress = overlayProgress(courses);

        let enrolled: any[] = [];
        let suggested: any[] = [];
        if (session?.user?.id) {
          try {
            const enrollments = await fetchDBUserEnrollments(session.user.id);
            const enrolledTitles = new Set<string>();
            const progressMap: Record<number, number> = {};

            enrollments.forEach((e) => {
              if (e.courses && e.courses.title) {
                enrolledTitles.add(e.courses.title.toLowerCase());
              }
              progressMap[e.course_id] = e.progress;
            });

            coursesWithProgress.forEach((c) => {
              const isEnrolled =
                enrolledTitles.has(c.title.toLowerCase()) ||
                (c.id !== undefined ? progressMap[c.id] !== undefined : false);

              if (isEnrolled) {
                enrolled.push({
                  ...c,
                  progress:
                    c.id !== undefined && progressMap[c.id] !== undefined
                      ? progressMap[c.id]
                      : c.progress || 0,
                });
              } else {
                suggested.push(c);
              }
            });
          } catch (e) {
            console.warn("Error partitioning on submitSurvey:", e);
            enrolled = [];
            suggested = coursesWithProgress;
          }
        } else {
          enrolled = [];
          suggested = coursesWithProgress;
        }

        const newRecs = {
          courses: coursesWithProgress,
          resources: resources.map((r) => ({ title: r.title, type: r.type, duration: "15 min" })),
          milestones,
          weeklyHoursTarget: answers.learningHours,
          nextAssessment,
        };

        if (session?.user?.id) {
          try {
            await saveDBRecommendations(session.user.id, newRecs);
          } catch (err) {
            console.warn("Failed to persist recommendations to DB:", err);
          }
        }

        const completedCount = enrolled.filter((c) => c.progress === 100).length;
        if (state.user) {
          updateState({
            recommendations: newRecs,
            enrolledCourses: enrolled,
            suggestedCourses: suggested,
            user: {
              ...state.user,
              coursesCompleted: completedCount,
            },
            isLoadingRecommendations: false,
          });
        } else {
          updateState({
            recommendations: newRecs,
            enrolledCourses: enrolled,
            suggestedCourses: suggested,
            isLoadingRecommendations: false,
          });
        }
      } catch (e) {
        console.warn("Supabase fetch recommendations failed after survey, using local:", e);
        const localRecs = getRecommendations(
          answers.focusDomain,
          answers.proficiency,
          answers.learningHours,
        );
        if (typeof window !== "undefined" && window.localStorage) {
          const email = state.user?.email || "guest";
          const savedProgress = window.localStorage.getItem(`courses_progress_${email}`);
          if (savedProgress) {
            try {
              const progressMap = JSON.parse(savedProgress);
              localRecs.courses = localRecs.courses.map((c) => ({
                ...c,
                progress: progressMap[c.title] !== undefined ? progressMap[c.title] : c.progress,
              }));
            } catch (e) { }
          }
        }

        const localCourses = localRecs.courses;
        const enrolled: any[] = [];
        const suggested = localCourses;

        const completedCount = enrolled.filter((c) => c.progress === 100).length;
        if (state.user) {
          updateState({
            recommendations: localRecs,
            enrolledCourses: enrolled,
            suggestedCourses: suggested,
            user: {
              ...state.user,
              coursesCompleted: completedCount,
            },
            isLoadingRecommendations: false,
          });
        } else {
          updateState({
            recommendations: localRecs,
            enrolledCourses: enrolled,
            suggestedCourses: suggested,
            isLoadingRecommendations: false,
          });
        }
      }
    },

    skipResurvey: () => {
      updateState({
        surveyCompleted: true,
        skippedResurveyAt: Date.now(),
        forceResurveyTriggered: false,
      });
    },

    triggerInstantResurvey: () => {
      updateState({
        forceResurveyTriggered: true,
      });
    },

    addXp: async (amount: number) => {
      const prevUser = state.user;
      if (!prevUser) return;
      const nextUser = {
        ...prevUser,
        xp: (prevUser.xp || 0) + amount,
      };
      updateState({ user: nextUser });
      try {
        const sessionData = await supabase.auth.getSession();
        const session = sessionData.data.session;
        if (session && session.user) {
          const userId = session.user.id;
          if (typeof window !== "undefined" && window.localStorage) {
            const saved = window.localStorage.getItem(`user_profile_${userId}`);
            const profile = saved ? JSON.parse(saved) : {};
            profile.xp = nextUser.xp;
            window.localStorage.setItem(`user_profile_${userId}`, JSON.stringify(profile));
          }

          await saveDBProfile(session.user.id, {
            name: nextUser.name,
            email: nextUser.email,
            focusDomain: state.surveyAnswers?.focusDomain || "Mobile",
            proficiency: state.surveyAnswers?.proficiency || "Beginner",
            learningHours: state.surveyAnswers?.learningHours || 5,
            streak: nextUser.streak,
            coursesCompleted: nextUser.coursesCompleted,
            careerFitScore: nextUser.careerFitScore,
            xp: nextUser.xp,
          });
        }
      } catch (e) {
        console.warn("Failed to save XP profile update:", e);
      }
    },

    completeCourse: async (courseTitle: string) => {
      const prevUser = state.user;
      if (!prevUser) return;

      const targetRef = normalizeCourseLedgerRef(courseTitle);
      const matchedEnrolled = (state.enrolledCourses || []).find(
        (c) => normalizeCourseLedgerRef(c.title) === targetRef || c.title === courseTitle,
      );
      const matchedRec = (state.recommendations?.courses || []).find(
        (c) => normalizeCourseLedgerRef(c.title) === targetRef || c.title === courseTitle,
      );
      const alreadyInLedger = (state.xpTransactions || []).some(
        (tx) => tx.ref_id === targetRef && Number(tx.delta) > 0,
      );
      const alreadyCompleted =
        matchedEnrolled?.progress === 100 ||
        matchedRec?.progress === 100 ||
        alreadyInLedger;

      const { deltaXp, refId } = computeCourseCompletionDelta(
        alreadyCompleted,
        courseTitle,
        100,
      );

      let nextRecs = state.recommendations;
      let nextEnrolled = state.enrolledCourses;
      if (nextRecs && nextRecs.courses) {
        nextRecs = {
          ...nextRecs,
          courses: nextRecs.courses.map((c) =>
            c.title === courseTitle ? { ...c, progress: 100 } : c,
          ),
        };
      }
      if (nextEnrolled) {
        nextEnrolled = nextEnrolled.map((c) =>
          c.title === courseTitle ? { ...c, progress: 100 } : c,
        );
      }

      const completedCount = nextEnrolled.filter((c) => c.progress === 100).length;

      const nextUser = {
        ...prevUser,
        coursesCompleted: completedCount,
        xp: clampXp((prevUser.xp || 0) + deltaXp),
      };

      const optimisticTx: XpTransaction | null =
        deltaXp > 0
          ? {
            id: `local_${refId}`,
            user_id: prevUser.id || prevUser.email,
            delta: deltaXp,
            reason: `Completed course: ${courseTitle}`,
            ref_id: refId,
            created_at: new Date().toISOString(),
          }
          : null;

      updateState({
        user: nextUser,
        recommendations: nextRecs,
        enrolledCourses: nextEnrolled,
        xpTransactions: optimisticTx
          ? [optimisticTx, ...state.xpTransactions.filter((t) => t.ref_id !== refId)]
          : state.xpTransactions,
      });

      if (prevUser.id && deltaXp > 0) {
        const courseTx = await recordXpTransaction(prevUser.id, {
          delta: deltaXp,
          reason: `Completed course: ${courseTitle}`,
          ref_id: refId,
        });
        if (courseTx) {
          updateState({
            xpTransactions: [
              courseTx,
              ...state.xpTransactions.filter((t) => t.ref_id !== refId),
            ],
          });
        }
      }

      if (typeof window !== "undefined" && window.localStorage) {
        const email = state.user?.email || "guest";
        const savedProgress = window.localStorage.getItem(`courses_progress_${email}`);
        const progressMap = savedProgress ? JSON.parse(savedProgress) : {};
        progressMap[courseTitle] = 100;
        window.localStorage.setItem(`courses_progress_${email}`, JSON.stringify(progressMap));
      }

      try {
        const sessionData = await supabase.auth.getSession();
        const session = sessionData.data.session;
        if (session && session.user) {
          const userId = session.user.id;
          if (typeof window !== "undefined" && window.localStorage) {
            const saved = window.localStorage.getItem(`user_profile_${userId}`);
            const profile = saved ? JSON.parse(saved) : {};
            profile.courses_completed = nextUser.coursesCompleted;
            profile.xp = nextUser.xp;
            window.localStorage.setItem(`user_profile_${userId}`, JSON.stringify(profile));
          }

          await saveDBProfile(session.user.id, {
            name: nextUser.name,
            email: nextUser.email,
            focusDomain: state.surveyAnswers?.focusDomain || "Mobile",
            proficiency: state.surveyAnswers?.proficiency || "Beginner",
            learningHours: state.surveyAnswers?.learningHours || 5,
            streak: nextUser.streak ?? 0,
            coursesCompleted: nextUser.coursesCompleted,
            careerFitScore: nextUser.careerFitScore ?? 0,
            xp: nextUser.xp,
          });

          if (nextRecs && nextRecs.courses) {
            await saveDBCourseProgress(session.user.id, nextRecs.courses);
          }
        }
      } catch (e) {
        console.warn("Failed to save completed course profile in Supabase:", e);
      }
    },

    updateCourseProgress: async (courseTitle: string, progress: number) => {
      let nextRecs = state.recommendations;
      if (nextRecs && nextRecs.courses) {
        nextRecs = {
          ...nextRecs,
          courses: nextRecs.courses.map((c) =>
            c.title === courseTitle ? { ...c, progress: Math.max(c.progress || 0, progress) } : c,
          ),
        };
      }
      updateState({ recommendations: nextRecs });

      if (typeof window !== "undefined" && window.localStorage) {
        const email = state.user?.email || "guest";
        const savedProgress = window.localStorage.getItem(`courses_progress_${email}`);
        const progressMap = savedProgress ? JSON.parse(savedProgress) : {};
        progressMap[courseTitle] = Math.max(progressMap[courseTitle] || 0, progress);
        window.localStorage.setItem(`courses_progress_${email}`, JSON.stringify(progressMap));
      }

      try {
        const sessionData = await supabase.auth.getSession();
        const session = sessionData.data.session;
        if (session && session.user && nextRecs && nextRecs.courses) {
          await saveDBCourseProgress(session.user.id, nextRecs.courses);
        }
      } catch (e) {
        console.warn("Failed to update course progress in Supabase:", e);
      }
    },

    submitAssessment: async (id: string, scorePct?: number | null) => {
      const prevUser = state.user;
      const focusDomain = state.surveyAnswers?.focusDomain || "Mobile";
      const proficiency = state.surveyAnswers?.proficiency || "Beginner";

      const sessionData = await supabase.auth
        .getSession()
        .catch(() => ({ data: { session: null } }));
      const sessionUser = sessionData.data.session?.user ?? null;
      const sessionUserId = sessionUser?.id || prevUser?.id || null;

      // Compute prior best XP & score for idempotent, delta-only retake awards
      const priorAwardTxs = (state.xpTransactions || []).filter(
        (tx) =>
          (tx.ref_id === `assessment:${id}` ||
            tx.ref_id?.startsWith(`assessment:${id}:delta:`)) &&
          Number(tx.delta) > 0,
      );
      let existingBestXpAwarded = priorAwardTxs.reduce(
        (sum, tx) => sum + Number(tx.delta || 0),
        0,
      );
      const alreadyAwardedBaseRef = (state.xpTransactions || []).some(
        (tx) => tx.ref_id === `assessment:${id}`,
      );
      let existingBestScorePct: number | null = null;

      if (sessionUserId) {
        try {
          const priorSubs = await fetchAssessmentSubmissions(sessionUserId, id);
          const nowMs = Date.now();
          const olderSubs = priorSubs.filter(
            (s) => nowMs - Date.parse(s.created_at) > 5000,
          );
          if (olderSubs.length > 0) {
            existingBestScorePct = Math.max(
              ...olderSubs.map((s) =>
                s.max_score > 0 ? Math.round((s.score / s.max_score) * 100) : 0,
              ),
            );
            const olderMaxXp = olderSubs.reduce(
              (mx, s) => Math.max(mx, Number(s.xp_awarded || 0)),
              0,
            );
            if (olderMaxXp > existingBestXpAwarded && existingBestXpAwarded === 0) {
              existingBestXpAwarded = olderMaxXp;
            }
          }
        } catch {
          // Fallback to ledger-tracked XP above
        }
      }

      const { deltaXp: xpEarned, refId: assessmentLedgerRef } =
        computeAssessmentRetakeXpDelta({
          assessmentId: id,
          baseReward: 800,
          newScorePct: scorePct,
          existingBestScorePct,
          existingBestXpAwarded,
          alreadyAwardedBaseRef,
        });

      let nextCareerFitScore = prevUser?.careerFitScore || 0;
      let nextCareerFitDetails = state.careerFitDetails;
      if (prevUser?.id) {
        try {
          const allAssessments = await fetchDBAssessments(prevUser.id, focusDomain, proficiency);
          const gradedList = allAssessments
            .filter((a: any) => a.status === "submitted" || a.id === id)
            .map((a: any) => {
              const explicit = a.id === id && typeof scorePct === "number" ? scorePct : a.score;
              return {
                subject: a.subject,
                skills: a.skills,
                scorePct: typeof explicit === "number" ? explicit : (scorePct ?? 75),
              };
            });
          nextCareerFitDetails = computeCareerFitScore({
            gradedAssessments: gradedList,
            targetDomain: focusDomain,
          });
          if (nextCareerFitDetails.score !== null) {
            nextCareerFitScore = nextCareerFitDetails.score;
          }
        } catch {
          if (typeof scorePct === "number") {
            nextCareerFitDetails = computeCareerFitScore({
              gradedAssessments: [{ subject: focusDomain, skills: [focusDomain], scorePct }],
              targetDomain: focusDomain,
            });
            if (nextCareerFitDetails.score !== null) nextCareerFitScore = nextCareerFitDetails.score;
          }
        }
      }

      const nextUser = prevUser
        ? {
          ...prevUser,
          streak: prevUser.streak || 0,
          careerFitScore: nextCareerFitScore,
          xp: clampXp((prevUser.xp || 0) + xpEarned),
        }
        : null;

      const optimisticTx: XpTransaction | null =
        xpEarned > 0
          ? {
            id: `local_${assessmentLedgerRef}`,
            user_id: sessionUserId || prevUser?.email || "",
            delta: xpEarned,
            reason: `Completed assessment${typeof scorePct === "number" ? ` (${Math.round(scorePct)}%)` : ""}`,
            ref_id: assessmentLedgerRef,
            created_at: new Date().toISOString(),
          }
          : null;

      updateState({
        submittedAssessmentId: id,
        user: nextUser,
        careerFitDetails: nextCareerFitDetails,
        xpTransactions: optimisticTx
          ? [optimisticTx, ...state.xpTransactions.filter((t) => t.ref_id !== assessmentLedgerRef)]
          : state.xpTransactions,
      });

      if (nextUser) {
        try {
          if (sessionUser) {
            const userId = sessionUser.id;
            if (xpEarned > 0) {
              const assTx = await recordXpTransaction(userId, {
                delta: xpEarned,
                reason: `Completed assessment${typeof scorePct === "number" ? ` (${Math.round(scorePct)}%)` : ""}`,
                ref_id: assessmentLedgerRef,
              });
              if (assTx) {
                updateState({
                  xpTransactions: [
                    assTx,
                    ...state.xpTransactions.filter((t) => t.ref_id !== assessmentLedgerRef),
                  ],
                });
              }
            }
            if (typeof window !== "undefined" && window.localStorage) {
              const saved = window.localStorage.getItem(`user_profile_${userId}`);
              const profile = saved ? JSON.parse(saved) : {};
              profile.courses_completed = nextUser.coursesCompleted;
              profile.career_fit_score = nextUser.careerFitScore;
              profile.xp = nextUser.xp;
              window.localStorage.setItem(`user_profile_${userId}`, JSON.stringify(profile));
            }

            await saveDBProfile(userId, {
              name: nextUser.name,
              email: nextUser.email,
              focusDomain: state.surveyAnswers?.focusDomain || "Mobile",
              proficiency: state.surveyAnswers?.proficiency || "Beginner",
              learningHours: state.surveyAnswers?.learningHours || 5,
              streak: nextUser.streak,
              coursesCompleted: nextUser.coursesCompleted,
              careerFitScore: nextUser.careerFitScore,
              xp: nextUser.xp,
            });

            // Update next assessment in store recommendations directly
            const nextAssessmentTitle = await getNextAssessmentTitle(
              userId,
              focusDomain,
              proficiency,
            );
            if (state.recommendations) {
              updateState({
                recommendations: {
                  ...state.recommendations,
                  nextAssessment: nextAssessmentTitle,
                },
              });
            }
          }
        } catch (e) {
          console.warn("Failed to save profile progress on assessment submission:", e);
        }
      }
    },

    toggleLowDataMode: () => {
      const nextMode = !state.lowDataMode;
      updateState({ lowDataMode: nextMode });
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem("low_data_mode", String(nextMode));
      }
    },

    cacheMaterial: (title: string, url: string) => {
      const alreadyCached = state.cachedMaterials.some((m) => m.title === title);
      if (alreadyCached) return;
      const nextCache = [...state.cachedMaterials, { title, url, cachedAt: Date.now() }];
      updateState({ cachedMaterials: nextCache });
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem("cached_materials", JSON.stringify(nextCache));
      }
    },

    clearOfflineCache: () => {
      updateState({ cachedMaterials: [] });
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem("cached_materials", "[]");
      }
    },

    resetSurvey: async () => {
      updateState({
        surveyCompleted: false,
        surveyAnswers: null,
        lastSurveyDate: null,
        recommendations: null,
      });

      // Clear survey state in localStorage
      if (typeof window !== "undefined" && window.localStorage) {
        const sessionData = await supabase.auth.getSession();
        const session = sessionData.data.session;
        if (session && session.user) {
          const email = session.user.email || "guest";
          window.localStorage.removeItem(`survey_completed_${email}`);
          window.localStorage.removeItem(`survey_answers_${email}`);
          window.localStorage.removeItem(`assessments_${session.user.id}_Mobile`);
          window.localStorage.removeItem(`assessments_${session.user.id}_Frontend`);
          window.localStorage.removeItem(`assessments_${session.user.id}_Backend`);
          window.localStorage.removeItem(`assessments_${session.user.id}_AI`);
        }
      }

      try {
        const sessionData = await supabase.auth.getSession();
        const session = sessionData.data.session;
        if (session && session.user) {
          const { error } = await supabase
            .from("profiles")
            .update({
              last_survey_date: null,
              focus_domain: "Mobile",
              proficiency: "Beginner",
              learning_hours: 5,
            })
            .eq("id", session.user.id);
          if (error) throw error;
        }
      } catch (err) {
        console.warn("Failed to clear survey state in database:", err);
      }
    },

    resetStore: () => {
      const prevUserId = state.user?.id;
      const prevEmail = state.user?.email;
      hasHydratedSession = false;

      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem("last_logged_in_user_id");
        window.localStorage.removeItem("supabase_session_token");
        if (prevUserId) {
          const keysToRemove: string[] = [];
          for (let i = 0; i < window.localStorage.length; i++) {
            const k = window.localStorage.key(i);
            if (
              k &&
              (k.includes(prevUserId) || (prevEmail && k.includes(prevEmail)))
            ) {
              keysToRemove.push(k);
            }
          }
          keysToRemove.forEach((k) => window.localStorage.removeItem(k));
        }
      }

      updateState({
        ...DEFAULT_STATE,
        lastSurveyDate: null,
        surveyCompleted: false,
        surveyAnswers: null,
        submittedAssessmentId: null,
        token: null,
        recommendations: null,
        isLoadingRecommendations: false,
        xpTransactions: [],
        careerFitDetails: { score: null, hasEnoughData: false, topSkills: [] },
        profileSyncError: null,
      });
    },

    triggerManualSurvey: () => {
      updateState({
        surveyCompleted: false,
      });
    },

    hydrateStore: () => {
      if (typeof window !== "undefined" && window.localStorage) {
        const lastUserId = window.localStorage.getItem("last_logged_in_user_id");
        const savedToken = window.localStorage.getItem("supabase_session_token");
        const savedTheme = normalizeThemeId(
          window.localStorage.getItem(THEME_STORAGE_KEY) ||
          window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY) ||
          "aurora",
        );

        const nextState: Partial<DashboardState> = {
          appTheme: savedTheme,
        };

        if (lastUserId && savedToken) {
          const savedProfile = window.localStorage.getItem(`user_profile_${lastUserId}`);
          if (savedProfile) {
            try {
              const parsedProfile = JSON.parse(savedProfile);
              nextState.user = {
                id: lastUserId,
                name: parsedProfile.name || "Student",
                email: parsedProfile.email || "",
                registeredAt: parsedProfile.created_at
                  ? new Date(parsedProfile.created_at).getTime()
                  : Date.now(),
                streak: parsedProfile.streak ?? 1,
                coursesCompleted: parsedProfile.courses_completed ?? 0,
                careerFitScore: parsedProfile.career_fit_score ?? 0,
                xp: parsedProfile.xp ?? 0,
              };
              nextState.token = savedToken;
              nextState.surveyCompleted =
                window.localStorage.getItem(`survey_completed_${parsedProfile.email}`) === "true";
              nextState.isLoadingProfile = false;

              const savedAnswers = window.localStorage.getItem(
                `survey_answers_${parsedProfile.email}`,
              );
              if (savedAnswers) {
                nextState.surveyAnswers = JSON.parse(savedAnswers);
              }

              const savedEnrolled = window.localStorage.getItem(`enrolled_courses_${lastUserId}`);
              if (savedEnrolled) {
                nextState.enrolledCourses = JSON.parse(savedEnrolled);
              }

              const savedSuggested = window.localStorage.getItem(`suggested_courses_${lastUserId}`);
              if (savedSuggested) {
                nextState.suggestedCourses = JSON.parse(savedSuggested);
              }
            } catch (e) { }
          }
        }
        updateState(nextState);
      }
    },

    setAppTheme: (themeKey: ThemeId | "light" | "dark") => {
      const normalized = normalizeThemeId(themeKey);
      const def = THEMES[normalized];
      updateState({ appTheme: normalized });
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
        window.localStorage.setItem(LEGACY_THEME_STORAGE_KEY, def.isDark ? "dark" : "light");
      }
      if (typeof document !== "undefined") {
        const root = document.documentElement;
        root.setAttribute("data-theme", normalized);
        if (def.isDark) {
          root.classList.add("dark");
        } else {
          root.classList.remove("dark");
        }
        root.style.colorScheme = def.isDark ? "dark" : "light";
      }
    },
  };
}

async function syncProfile(userId: string, userEmail: string, userName: string, session: any) {
  updateState({ isLoadingProfile: true, profileSyncError: null });
  try {
    const { data: dbProfile, error: dbFetchError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (dbFetchError) throw dbFetchError;
    // Confirm the user is still logged in with the same session token before updating state
    if (state.token !== session.access_token) return;

    const now = new Date();
    const todayStr = now.toDateString();
    const registrationDateObj = new Date(session.user.created_at || now);

    // Read cached profile from localStorage if dbProfile is null/missing
    let cachedProfile: any = null;
    if (typeof window !== "undefined" && window.localStorage) {
      const saved = window.localStorage.getItem(`user_profile_${userId}`);
      if (saved) {
        try {
          cachedProfile = JSON.parse(saved);
        } catch (e) { }
      }
    }

    const profile = dbProfile || cachedProfile;

    let finalStreak = 1;
    const finalLastActive = now.toISOString();
    let finalCoursesCompleted = 0;
    let finalCareerFitScore = 0;
    let finalXp = 0;

    if (!profile) {
      // Create new user profile in database immediately upon registration
      finalStreak = 1;
      finalCoursesCompleted = 0;
      finalCareerFitScore = 0;
      finalXp = 0;

      await saveDBProfile(userId, {
        name: userName,
        email: userEmail,
        streak: 1,
        createdAt: registrationDateObj.toISOString(),
        lastActiveDate: finalLastActive,
        coursesCompleted: 0,
        careerFitScore: 0,
        xp: 0,
      });

      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(
          `user_profile_${userId}`,
          JSON.stringify({
            name: userName,
            email: userEmail,
            streak: 1,
            created_at: registrationDateObj.toISOString(),
            last_active_date: finalLastActive,
            courses_completed: 0,
            career_fit_score: 0,
            xp: 0,
          }),
        );
      }
    } else {
      const lastActiveStr =
        profile.last_active_date || profile.lastActiveDate
          ? new Date(profile.last_active_date || profile.lastActiveDate).toDateString()
          : "";
      finalCoursesCompleted = profile.courses_completed ?? profile.coursesCompleted ?? 0;
      finalCareerFitScore = profile.career_fit_score ?? profile.careerFitScore ?? 0;
      const rawDbXp = profile.xp ?? 0;
      if (typeof rawDbXp === "number" && rawDbXp < 0) {
        console.warn("[XP Guard] API returned negative XP value:", rawDbXp, "clamping to 0.");
      }
      finalXp = clampXp(rawDbXp);

      finalStreak = computeNextStreakOnLogin(
        profile.streak ?? 0,
        profile.last_active_date || profile.lastActiveDate || null,
        now,
      );

      await saveDBProfile(userId, {
        streak: finalStreak,
        lastActiveDate: finalLastActive,
      });

      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(
          `user_profile_${userId}`,
          JSON.stringify({
            name: profile.name || userName,
            email: userEmail,
            streak: finalStreak,
            created_at:
              profile.created_at || profile.createdAt || registrationDateObj.toISOString(),
            last_active_date: finalLastActive,
            courses_completed: finalCoursesCompleted,
            career_fit_score: finalCareerFitScore,
            xp: finalXp,
          }),
        );
      }
    }

    let localSurveyDone = false;
    let localAnswers = null;
    if (typeof window !== "undefined" && window.localStorage) {
      localSurveyDone = window.localStorage.getItem(`survey_completed_${userEmail}`) === "true";
      const saved = window.localStorage.getItem(`survey_answers_${userEmail}`);
      if (saved) {
        try {
          localAnswers = JSON.parse(saved);
        } catch (e) { }
      }
    }

    const activeDomain =
      profile?.focus_domain || profile?.focusDomain || localAnswers?.focusDomain || "Mobile";
    const activeProficiency =
      profile?.proficiency || localAnswers?.proficiency || "Beginner";
    const [ledger, syncedAssessments] = await Promise.all([
      fetchXpTransactions(userId),
      fetchDBAssessments(userId, activeDomain, activeProficiency).catch(() => []),
    ]);
    const gradedAssessments = (syncedAssessments || [])
      .filter((a: any) => a.status === "submitted")
      .map((a: any) => ({
        subject: a.subject,
        skills: a.skills,
        scorePct: typeof a.score === "number" ? a.score : null,
      }));
    const computedFit = computeCareerFitScore({
      gradedAssessments,
      targetDomain: activeDomain,
    });
    const resolvedFitScore =
      computedFit.hasEnoughData && computedFit.score !== null
        ? computedFit.score
        : finalCareerFitScore;

    updateState({
      isLoadingProfile: false,
      isProfileHydrated: true,
      profileSyncError: null,
      xpTransactions: ledger,
      careerFitDetails: computedFit.hasEnoughData
        ? computedFit
        : finalCareerFitScore > 0
          ? {
            score: finalCareerFitScore,
            hasEnoughData: true,
            topSkills: [{ skill: activeDomain, bestPct: finalCareerFitScore, weight: 1 }],
          }
          : { score: null, hasEnoughData: false, topSkills: [] },
      user: {
        id: userId,
        name: profile?.name || userName,
        email: userEmail,
        registeredAt: new Date(
          profile?.created_at || profile?.createdAt || registrationDateObj,
        ).getTime(),
        streak: finalStreak,
        coursesCompleted: finalCoursesCompleted,
        careerFitScore: resolvedFitScore,
        xp: clampXp(finalXp),
      },
      surveyCompleted:
        localSurveyDone ||
        (profile
          ? !!profile.last_survey_date ||
          !!profile.lastSurveyDate ||
          !!profile.focus_domain ||
          !!profile.focusDomain
          : false),
      lastSurveyDate:
        profile?.last_survey_date || profile?.lastSurveyDate
          ? new Date(profile.last_survey_date || profile.lastSurveyDate).getTime()
          : localSurveyDone
            ? Date.now()
            : null,
      surveyAnswers:
        profile && (profile.focus_domain || profile.focusDomain)
          ? {
            focusDomain: profile.focus_domain || profile.focusDomain,
            proficiency: profile.proficiency || "Beginner",
            learningHours: profile.learning_hours || profile.learningHours || 5,
          }
          : localAnswers || null,
    });
  } catch (err) {
    console.warn("Background fetch profile failed:", err);
    updateState({
      isLoadingProfile: false,
      profileSyncError: "Unable to sync your latest progress right now. Showing saved values.",
    });
  }
}

// Keep store session synced with Supabase Auth state changes
supabase.auth.onAuthStateChange((event: any, session: any) => {
  if (state.isRecoveringPassword) {
    // Prevent auto-login / dashboard redirect during recovery password reset step
    return;
  }

  if (!session || !session.user) {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem("last_logged_in_user_id");
      window.localStorage.removeItem("supabase_session_token");
    }
    updateState({
      user: null,
      surveyCompleted: false,
      surveyAnswers: null,
      token: null,
      recommendations: null,
      isLoadingProfile: false,
    });
    return;
  }

  // Optimization: If already authenticated with the same access token and profile is fully loaded, DO NOT reset state
  if (state.token === session.access_token && state.user !== null && state.isProfileHydrated) {
    return;
  }

  const userId = session.user.id;
  const userEmail = session.user.email || "";
  const userName = session.user.user_metadata?.full_name || userEmail.split("@")[0] || "Student";
  const userCreatedAt = new Date(session.user.created_at || Date.now()).getTime();

  let cachedSurveyCompleted = false;
  let cachedProfile: any = null;
  let cachedAnswers: any = null;
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem("last_logged_in_user_id", userId);
    window.localStorage.setItem("supabase_session_token", session.access_token);
    cachedSurveyCompleted =
      window.localStorage.getItem(`survey_completed_${userEmail}`) === "true";
    const savedProfile = window.localStorage.getItem(`user_profile_${userId}`);
    if (savedProfile) {
      try {
        cachedProfile = JSON.parse(savedProfile);
      } catch (e) { }
    }
    const savedAnswers = window.localStorage.getItem(`survey_answers_${userEmail}`);
    if (savedAnswers) {
      try {
        cachedAnswers = JSON.parse(savedAnswers);
      } catch (e) { }
    }
  }

  // Preserve known user progress & cached values instead of zeroing out before syncProfile resolves
  updateState({
    isLoadingProfile: true,
    user: preserveProgressOnAuthTransition(
      state.user,
      {
        id: userId,
        name: userName,
        email: userEmail,
        registeredAt: userCreatedAt,
      },
      undefined,
      cachedProfile,
    ),
    surveyCompleted: state.surveyCompleted || cachedSurveyCompleted,
    surveyAnswers: state.surveyAnswers || cachedAnswers || null,
    token: session.access_token,
  });

  syncProfile(userId, userEmail, userName, session);
});

export type { SurveyAnswers, UserProfile };

export const themeColors = {
  light: THEMES.aurora.colors,
  dark: THEMES.midnight.colors,
  aurora: THEMES.aurora.colors,
  midnight: THEMES.midnight.colors,
  sunrise: THEMES.sunrise.colors,
  forest: THEMES.forest.colors,
  contrast: THEMES.contrast.colors,
};

export type { ThemeId };
export { isValidThemeId, normalizeThemeId };
