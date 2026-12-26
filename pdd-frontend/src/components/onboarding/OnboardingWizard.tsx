import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChartFill,
  BookHalf,
  BriefcaseFill,
  CalendarEvent,
  CheckCircleFill,
  Clock,
  CodeSlash,
  Compass,
  Cpu,
  Database,
  Fire,
  GearFill,
  Globe,
  JournalCheck,
  Layers,
  LightningChargeFill,
  PeopleFill,
  Phone,
  PlayCircle,
  Search,
  Server,
  Stars,
} from "react-bootstrap-icons";
import logo from "@/assets/logo.png";
import { useDashboardStore } from "@/lib/store";
import { usePreferences } from "@/lib/preferences";
import { SPRING_TOKENS } from "@/lib/motion";
import {
  ADAPTIVE_PLACEMENT_BANK,
  BlockerId,
  buildPersonalizedLearningPlan,
  DeadlineId,
  DEFAULT_ONBOARDING_ANSWERS,
  GeneratedLearningPlan,
  GoalReasonId,
  inferInitialProficiency,
  LearningStyleId,
  OnboardingAnswers,
  pickNextAdaptiveQuestion,
  PlacementAnswerRecord,
  PreferredDay,
  PreferredTime,
  resolveConcreteRole,
  ROLE_SKILLS_REQUIREMENTS,
  scorePlacementAnswers,
  SessionLengthOption,
  SKILL_NAME_BY_ID,
  SkillLevelValue,
  TargetRoleName,
} from "@/lib/onboarding-engine";
import {
  clearOnboardingDraft,
  recordCatalogGapLocal,
  setOnboardingRemindLater,
  trackOnboardingEvent,
} from "@/lib/onboarding-storage";
import {
  deleteAllOnboardingDataWithRemote,
  loadOnboardingDraftWithRemote,
  persistUserSkillsToDB,
  savePersonalizedPlanToDB,
  syncOnboardingDraftToDB,
} from "@/lib/onboarding-sync";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "@/components/ui/toast";
import { SegmentedControl } from "@/components/motion";
import { PathwayProgressIllustration } from "./OnboardingIllustrations";
import { PlanRevealView } from "./PlanRevealView";

type StepSection = "Goals" | "Interests" | "Skills" | "Time" | "Plan";

interface WizardStepDef {
  id: string;
  section: StepSection;
  sectionIdx: number;
  optional: boolean;
  title: string;
  why: string;
}

const GOAL_REASONS: Array<{
  id: GoalReasonId;
  label: string;
  desc: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "first_job", label: "Land my first job or internship", desc: "Build interview-ready skills and portfolio proof", Icon: BriefcaseFill },
  { id: "switch_careers", label: "Switch careers", desc: "Move smoothly into tech from another field", Icon: Compass },
  { id: "level_up", label: "Level up in my current job", desc: "Deepen architecture, speed, or new stacks", Icon: BarChartFill },
  { id: "build_project", label: "Build a project or startup", desc: "Ship something real for users", Icon: LightningChargeFill },
  { id: "college_exams", label: "Prepare for college or exams", desc: "Strengthen core concepts and quizzes", Icon: JournalCheck },
  { id: "curious", label: "Just curious", desc: "Explore without pressure or strict deadlines", Icon: Stars },
];

const ROLE_OPTIONS: Array<{
  id: TargetRoleName;
  desc: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "Frontend Developer", desc: "Interfaces, React, TypeScript & accessibility", Icon: CodeSlash },
  { id: "Backend Developer", desc: "APIs, databases, scalability & Node.js", Icon: Server },
  { id: "Full-Stack Developer", desc: "End-to-end product web apps & servers", Icon: Layers },
  { id: "Data Analyst", desc: "SQL, Python wrangling & dashboards", Icon: Database },
  { id: "ML/AI Engineer", desc: "PyTorch, NLP, models & applied AI", Icon: Cpu },
  { id: "Mobile Developer", desc: "React Native, Expo & native device flows", Icon: Phone },
  { id: "UI/UX Designer", desc: "Design systems, visual hierarchy & CSS", Icon: Stars },
  { id: "DevOps", desc: "Containers, Linux, CI/CD & reliability", Icon: GearFill },
  { id: "Other", desc: "Tell us your own role or focus", Icon: Globe },
  { id: "Not sure yet", desc: "Help me pick based on what sounds fun", Icon: Compass },
];

const ROLE_FINDER_PROMPTS = [
  { cue: "websites visuals design", label: "Visual interfaces people click and touch", suggests: "Frontend Developer" },
  { cue: "apis server database", label: "Behind-the-scenes APIs, data & architecture", suggests: "Backend Developer" },
  { cue: "mobile phone apps", label: "Phone apps on iOS and Android", suggests: "Mobile Developer" },
  { cue: "data chart sql", label: "Finding patterns in charts and spreadsheets", suggests: "Data Analyst" },
  { cue: "ai model python", label: "Training AI models and smart tools", suggests: "ML/AI Engineer" },
];

const DEADLINES: Array<{ id: DeadlineId; label: string; desc: string }> = [
  { id: "3_months", label: "3 months", desc: "Focused sprint toward applications" },
  { id: "6_months", label: "6 months", desc: "Steady pace with project depth" },
  { id: "1_year", label: "1 year", desc: "Deep mastery from the ground up" },
  { id: "no_deadline", label: "No deadline", desc: "Learn comfortably at your own rhythm" },
];

const INTEREST_CHIPS = [
  "Websites",
  "Mobile apps",
  "Games",
  "Data dashboards",
  "AI tools",
  "Automation",
  "Design systems",
  "APIs and backend services",
  "Open source",
];

const LEARNING_STYLES: Array<{
  id: LearningStyleId;
  label: string;
  desc: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "videos", label: "Short videos", desc: "Visual walkthroughs you can code along with", Icon: PlayCircle },
  { id: "docs", label: "Reading docs", desc: "Structured guides and references", Icon: BookHalf },
  { id: "exercises", label: "Interactive exercises", desc: "Quick drills to lock in concepts", Icon: CheckCircleFill },
  { id: "projects", label: "Building projects", desc: "Learn by shipping real portfolio work", Icon: CodeSlash },
  { id: "buddy", label: "Learning with a study buddy", desc: "Shared focus timers and peer encouragement", Icon: PeopleFill },
];

const BLOCKERS: Array<{ id: BlockerId; label: string; hint: string }> = [
  { id: "consistency", label: "Staying consistent", hint: "We'll schedule predictable days and gentle reminders." },
  { id: "direction", label: "Not knowing what to learn next", hint: "We'll lock one clear 'Start here' step at a time." },
  { id: "overwhelm", label: "Too much content", hint: "We'll hide extra tracks so you only see essentials." },
  { id: "getting_stuck", label: "Getting stuck without help", hint: "We'll highlight peer matching and AI study tips." },
  { id: "limited_time", label: "Limited time", hint: "We'll fit lessons into realistic short sessions." },
];

const BUILT_BEFORE_OPTIONS = [
  { id: "nothing", label: "Nothing yet" },
  { id: "html_page", label: "A small HTML page" },
  { id: "js_app", label: "A JavaScript app" },
  { id: "react_project", label: "A React project" },
  { id: "fullstack", label: "A full-stack project" },
  { id: "deployed", label: "Something deployed online" },
];

const SKILL_LEVEL_LABELS: Array<{ value: SkillLevelValue; short: string; tip: string }> = [
  { value: 0, short: "New to me", tip: "Never tried it yet or saw it once briefly." },
  { value: 1, short: "Learning", tip: "Built small pieces with tutorials or notes." },
  { value: 2, short: "Comfortable", tip: "Can build features on my own cleanly." },
  { value: 3, short: "Could teach it", tip: "Ready for advanced patterns or to skip intro lessons." },
];

const DAYS: PreferredDay[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIMES: PreferredTime[] = ["Morning", "Afternoon", "Evening", "Late night"];
const SESSION_LENGTHS: Array<{ value: SessionLengthOption; label: string; desc: string }> = [
  { value: 15, label: "15 min", desc: "Quick daily momentum" },
  { value: 30, label: "30 min", desc: "Sweet spot for steady focus" },
  { value: 60, label: "60 min", desc: "Deep project immersion" },
  { value: "flexible", label: "Flexible", desc: "Adapts to your week" },
];

function validateOptionalUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (!/^https?:\/\/.+\..+/i.test(trimmed)) {
    return "Enter a valid URL starting with https:// (for example, https://github.com/you)";
  }
  return null;
}

export function OnboardingWizard({ isRetake = false }: { isRetake?: boolean }) {
  const store = useDashboardStore();
  const navigate = useNavigate();
  const { prefersReducedMotion, haptic } = usePreferences();
  const userId = store.user?.id;
  const userEmail = store.user?.email;

  const [answers, setAnswers] = useState<OnboardingAnswers>(DEFAULT_ONBOARDING_ANSWERS);
  const [hydrated, setHydrated] = useState(false);
  const [dir, setDir] = useState(1);
  const [roleQuery, setRoleQuery] = useState("");
  const [showPlanReveal, setShowPlanReveal] = useState(false);
  const [urlErrors, setUrlErrors] = useState<{ github?: string | null; portfolio?: string | null }>({});

  // Adaptive placement check state (Question 9)
  const [placementDiff, setPlacementDiff] = useState<1 | 2 | 3>(2);
  const [placementAskedIds, setPlacementAskedIds] = useState<string[]>([]);
  const [placementRecords, setPlacementRecords] = useState<PlacementAnswerRecord[]>([]);
  const [placementSummary, setPlacementSummary] = useState<string | null>(null);

  // Load saved draft on mount (supports cross-device resume cleanly)
  useEffect(() => {
    let active = true;
    async function load() {
      const draft = await loadOnboardingDraftWithRemote(userId);
      if (!active) return;
      if (isRetake && draft.currentStepIndex > 11) {
        setAnswers({ ...draft, currentStepIndex: 0 });
      } else {
        setAnswers(draft);
      }
      if (draft.placementSummary) {
        setPlacementSummary(draft.placementSummary);
      }
      setHydrated(true);
    }
    void load();
    return () => {
      active = false;
    };
  }, [userId, isRetake]);

  const { resolvedRole, mappedDomain } = useMemo(
    () =>
      resolveConcreteRole(
        answers.targetRole,
        answers.undecidedInterestCue,
        answers.otherRoleText,
      ),
    [answers.targetRole, answers.undecidedInterestCue, answers.otherRoleText],
  );

  // Dynamic ordered step sequence (branches cleanly if "Not sure yet" is selected)
  const steps = useMemo<WizardStepDef[]>(() => {
    const list: WizardStepDef[] = [
      {
        id: "goal",
        section: "Goals",
        sectionIdx: 0,
        optional: false,
        title: "What brings you here?",
        why: "This sets the tone of your roadmap — interview prep, career switch, or exploratory projects.",
      },
      {
        id: "role",
        section: "Goals",
        sectionIdx: 0,
        optional: false,
        title: "Which role are you aiming for?",
        why: "We match your target role to real skills employers look for.",
      },
    ];

    if (answers.targetRole === "Not sure yet") {
      list.push({
        id: "role_finder",
        section: "Goals",
        sectionIdx: 0,
        optional: true,
        title: "Which kind of work sounds most interesting?",
        why: "No wrong answers — pick one so we can suggest a starting role you can change anytime.",
      });
    }

    list.push(
      {
        id: "deadline",
        section: "Goals",
        sectionIdx: 0,
        optional: true,
        title: "When do you want to be job-ready?",
        why: "Used to test if your weekly study hours realistically fit your timeline.",
      },
      {
        id: "interests",
        section: "Interests",
        sectionIdx: 1,
        optional: true,
        title: "What do you enjoy building?",
        why: "We prioritize courses and project examples around things you actually want to make (up to 5).",
      },
      {
        id: "learning_styles",
        section: "Interests",
        sectionIdx: 1,
        optional: true,
        title: "How do you like to learn?",
        why: "Helps rank video courses, docs-heavy guides, or buddy-friendly tracks higher.",
      },
      {
        id: "blockers",
        section: "Interests",
        sectionIdx: 1,
        optional: true,
        title: "What usually gets in your way?",
        why: "Tunes session sizing, reminders, and study buddy prompts to keep momentum.",
      },
      {
        id: "built_before",
        section: "Skills",
        sectionIdx: 2,
        optional: true,
        title: "What have you already built or tried?",
        why: "Avoids repeating Day-1 setup if you have already shipped small code.",
      },
      {
        id: "skill_map",
        section: "Skills",
        sectionIdx: 2,
        optional: true,
        title: `Where are you on ${resolvedRole} skills?`,
        why: "Every skill rated honestly lets us skip topics you know or test out fast.",
      },
      {
        id: "placement_check",
        section: "Skills",
        sectionIdx: 2,
        optional: true,
        title: "Quick skill check, no pressure",
        why: "5–6 adaptive questions calibrate your starting level accurately — 'I don't know' is encouraged.",
      },
      {
        id: "hours",
        section: "Time",
        sectionIdx: 3,
        optional: true,
        title: "How much time can you give each week?",
        why: "Turns course video lengths into real calendar weeks and completion dates.",
      },
      {
        id: "schedule_slots",
        section: "Time",
        sectionIdx: 3,
        optional: true,
        title: "Which days and times work best?",
        why: "Maps study blocks onto your actual week (you can drag to adjust anytime).",
      },
      {
        id: "session_length",
        section: "Time",
        sectionIdx: 3,
        optional: true,
        title: "Preferred session length?",
        why: "Splits lessons into manageable chunks instead of long overwhelming marathons.",
      },
    );

    return list;
  }, [answers.targetRole, resolvedRole]);

  const safeStepIdx = Math.min(Math.max(0, answers.currentStepIndex || 0), steps.length - 1);
  const currentStep = steps[safeStepIdx];

  const updateAnswers = useCallback(
    (patch: Partial<OnboardingAnswers>) => {
      setAnswers((prev) => {
        const next = { ...prev, ...patch };
        if (userId) {
          void syncOnboardingDraftToDB(userId, next);
        } else {
          void syncOnboardingDraftToDB("", next);
        }
        return next;
      });
    },
    [userId],
  );

  // Current adaptive question
  const currentPlacementQuestion = useMemo(() => {
    if (currentStep.id !== "placement_check" || placementSummary || placementRecords.length >= 6) {
      return null;
    }
    return pickNextAdaptiveQuestion(placementAskedIds, placementDiff, mappedDomain);
  }, [
    currentStep.id,
    placementSummary,
    placementRecords.length,
    placementAskedIds,
    placementDiff,
    mappedDomain,
  ]);

  const canAdvanceCurrent = useMemo(() => {
    if (currentStep.id === "goal") return Boolean(answers.goalReason);
    if (currentStep.id === "role") {
      if (!answers.targetRole) return false;
      if (answers.targetRole === "Other" && !(answers.otherRoleText || "").trim()) return false;
      return true;
    }
    if (currentStep.id === "built_before") {
      return !urlErrors.github && !urlErrors.portfolio;
    }
    return true;
  }, [currentStep.id, answers, urlErrors]);

  const goNext = useCallback(
    (wasSkipped = false) => {
      if (!wasSkipped && !canAdvanceCurrent) {
        toast.info("Choose an option before continuing");
        return;
      }

      trackOnboardingEvent(userId, {
        type: wasSkipped ? "step_skipped" : "step_completed",
        stepIndex: safeStepIdx,
        stepId: currentStep.id,
      });
      haptic("tap");

      if (safeStepIdx >= steps.length - 1) {
        setShowPlanReveal(true);
        return;
      }
      setDir(1);
      updateAnswers({ currentStepIndex: safeStepIdx + 1 });
    },
    [canAdvanceCurrent, userId, safeStepIdx, currentStep.id, steps.length, updateAnswers, haptic],
  );

  const goBack = useCallback(() => {
    if (showPlanReveal) {
      setShowPlanReveal(false);
      return;
    }
    if (safeStepIdx <= 0) return;
    setDir(-1);
    updateAnswers({ currentStepIndex: safeStepIdx - 1 });
  }, [showPlanReveal, safeStepIdx, updateAnswers]);

  const handleSaveAndExit = async () => {
    await syncOnboardingDraftToDB(userId || "", answers);
    trackOnboardingEvent(userId, {
      type: "drop_off_save_exit",
      stepIndex: safeStepIdx,
      stepId: currentStep.id,
    });
    toast.success("Saved", {
      description: "Your progress is saved. Pick back up anytime from Dashboard or Profile.",
    });
    navigate({ to: "/" });
  };

  const handleRemindLater = async () => {
    setOnboardingRemindLater(userId, true);
    await syncOnboardingDraftToDB(userId || "", { ...answers, remindLater: true });
    store.skipResurvey();
    toast.success("Saved", {
      description: "Moved to a quick card on your Dashboard.",
    });
    navigate({ to: "/" });
  };

  const handlePlacementChoice = (selectedIdx: number) => {
    if (!currentPlacementQuestion) return;
    const correct = selectedIdx === currentPlacementQuestion.correctAnswer;
    const nextRec: PlacementAnswerRecord = {
      questionId: currentPlacementQuestion.id,
      skillId: currentPlacementQuestion.skillId,
      difficulty: currentPlacementQuestion.difficulty,
      selectedOption: selectedIdx,
      correct,
    };
    const nextRecords = [...placementRecords, nextRec];
    const nextAsked = [...placementAskedIds, currentPlacementQuestion.id];
    const nextDiff = (
      correct
        ? Math.min(3, placementDiff + 1)
        : Math.max(1, placementDiff - 1)
    ) as 1 | 2 | 3;

    setPlacementRecords(nextRecords);
    setPlacementAskedIds(nextAsked);
    setPlacementDiff(nextDiff);
    haptic(correct ? "success" : "tap");

    const nextQ =
      nextRecords.length < 6
        ? pickNextAdaptiveQuestion(nextAsked, nextDiff, mappedDomain)
        : null;

    if (!nextQ || nextRecords.length >= 6) {
      const scored = scorePlacementAnswers(nextRecords);
      setPlacementSummary(scored.summary);
      updateAnswers({
        skillLevels: {
          ...answers.skillLevels,
          ...scored.skillOverrides,
        },
        placementResults: nextRecords,
        placementSummary: scored.summary,
      });
    }
  };

  // Keyboard shortcuts: 1-9 to select, Enter to continue, Backspace/Esc to go back
  useEffect(() => {
    if (showPlanReveal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") {
        if (e.key === "Escape") {
          (e.target as HTMLElement).blur();
        }
        return;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        goNext(false);
        return;
      }
      if (e.key === "Backspace" || e.key === "Escape") {
        e.preventDefault();
        goBack();
        return;
      }

      const num = Number(e.key);
      if (!Number.isInteger(num) || num < 1 || num > 9) return;
      const idx = num - 1;

      if (currentStep.id === "goal" && GOAL_REASONS[idx]) {
        updateAnswers({ goalReason: GOAL_REASONS[idx].id });
      } else if (currentStep.id === "role" && ROLE_OPTIONS[idx]) {
        updateAnswers({ targetRole: ROLE_OPTIONS[idx].id });
      } else if (currentStep.id === "deadline" && DEADLINES[idx]) {
        updateAnswers({ deadline: DEADLINES[idx].id });
      } else if (currentStep.id === "interests" && INTEREST_CHIPS[idx]) {
        const chip = INTEREST_CHIPS[idx];
        const exists = answers.interests.includes(chip);
        if (!exists && answers.interests.length >= 5) return;
        updateAnswers({
          interests: exists
            ? answers.interests.filter((x) => x !== chip)
            : [...answers.interests, chip],
        });
      } else if (currentStep.id === "learning_styles" && LEARNING_STYLES[idx]) {
        const styleId = LEARNING_STYLES[idx].id;
        const exists = answers.learningStyles.includes(styleId);
        updateAnswers({
          learningStyles: exists
            ? answers.learningStyles.filter((x) => x !== styleId)
            : [...answers.learningStyles, styleId],
        });
      } else if (currentStep.id === "blockers" && BLOCKERS[idx]) {
        const bId = BLOCKERS[idx].id;
        const exists = answers.blockers.includes(bId);
        updateAnswers({
          blockers: exists
            ? answers.blockers.filter((x) => x !== bId)
            : [...answers.blockers, bId],
        });
      } else if (currentStep.id === "session_length" && SESSION_LENGTHS[idx]) {
        updateAnswers({ sessionLength: SESSION_LENGTHS[idx].value });
      } else if (currentStep.id === "placement_check" && currentPlacementQuestion) {
        if (idx < currentPlacementQuestion.options.length) {
          handlePlacementChoice(idx);
        } else if (idx === currentPlacementQuestion.options.length) {
          handlePlacementChoice(-1);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    showPlanReveal,
    currentStep.id,
    answers,
    goNext,
    goBack,
    updateAnswers,
    currentPlacementQuestion,
  ]);

  const roleSkills = useMemo(
    () =>
      ROLE_SKILLS_REQUIREMENTS[resolvedRole] ||
      ROLE_SKILLS_REQUIREMENTS["Frontend Developer"],
    [resolvedRole],
  );

  const filteredRoles = useMemo(() => {
    const q = roleQuery.trim().toLowerCase();
    if (!q) return ROLE_OPTIONS;
    return ROLE_OPTIONS.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.desc.toLowerCase().includes(q),
    );
  }, [roleQuery]);

  const remainingMinutes = Math.max(
    1,
    Math.ceil(((steps.length - 1 - safeStepIdx) * 18) / 60),
  );
  const progressPercent = showPlanReveal
    ? 100
    : Math.round(((safeStepIdx + 1) / (steps.length + 1)) * 100);

  const handleFinalizePlan = async (plan: GeneratedLearningPlan) => {
    const completedIso = new Date().toISOString();
    if (plan.loggedGapRole) {
      recordCatalogGapLocal(plan.loggedGapRole);
    }

    await Promise.all([
      syncOnboardingDraftToDB(userId || "", { ...answers, remindLater: false }, completedIso),
      userId ? persistUserSkillsToDB(userId, answers) : Promise.resolve(),
      savePersonalizedPlanToDB(userId, plan),
    ]);
    setOnboardingRemindLater(userId, false);
    trackOnboardingEvent(userId, {
      type: "plan_created",
      stepIndex: steps.length,
      stepId: "plan_reveal",
    });

    await store.submitSurvey({
      focusDomain: plan.mappedDomain,
      proficiency: inferInitialProficiency(answers, plan.targetRole),
      learningHours: plan.hoursPerWeek,
      existingKnowledge: Object.entries(answers.skillLevels)
        .filter(([, v]) => v.level >= 2)
        .map(([id]) => id),
      targetLearningGoal: plan.items[0]?.courseTitle,
    });

    if (plan.status === "active") {
      toast.success("Plan created", {
        description: `${plan.items.length} courses and weekly sessions added to your Dashboard.`,
      });
      navigate({ to: "/" });
    } else {
      toast.success("Saved", {
        description: "Plan paused. Activate it anytime from your Dashboard or Profile.",
      });
      navigate({ to: "/" });
    }
  };

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-text-muted">
        Loading your pathway...
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-background text-text">
      {/* Slim Calm Sticky Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur px-4 py-3 sm:px-6">
        <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={typeof logo === "string" ? logo : (logo as any).uri || "/logo.png"}
              alt="EduSync"
              className="h-8 w-8 rounded-lg border border-border object-contain bg-surface"
            />
            <div className="hidden sm:block">
              <p className="font-display text-sm font-bold leading-none text-text">
                Build your pathway
              </p>
              <p className="text-[11px] text-text-muted">
                {showPlanReveal ? "Review your plan" : `About ${remainingMinutes} min left`}
              </p>
            </div>
          </div>

          <div className="flex-1 max-w-md space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <div className="flex items-center gap-2">
                {(["Goals", "Interests", "Skills", "Time", "Plan"] as StepSection[]).map(
                  (sec, idx) => {
                    const activeIdx = showPlanReveal ? 4 : currentStep.sectionIdx;
                    const active = idx === activeIdx;
                    const done = idx < activeIdx;
                    return (
                      <span
                        key={sec}
                        className={cn(
                          "transition-colors",
                          active
                            ? "text-primary font-bold"
                            : done
                              ? "text-text"
                              : "text-text-muted/65",
                        )}
                      >
                        {sec}
                      </span>
                    );
                  },
                )}
              </div>
              <PathwayProgressIllustration
                activeSectionIndex={showPlanReveal ? 4 : currentStep.sectionIdx}
              />
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!showPlanReveal && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void handleRemindLater()}
                className="hidden md:inline-flex text-xs text-text-muted rounded-xl"
              >
                Remind me later
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleSaveAndExit()}
              className="rounded-xl text-xs font-semibold"
            >
              Save and exit
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col justify-center px-4 py-6 sm:px-6">
        {/* Screen reader step announcement */}
        <div className="sr-only" aria-live="polite">
          {showPlanReveal
            ? "Plan overview ready"
            : `${currentStep.section}: ${currentStep.title}`}
        </div>

        {showPlanReveal ? (
          <PlanRevealView
            answers={answers}
            onUpdateHours={(hrs) => updateAnswers({ hoursPerWeek: hrs })}
            onActivatePlan={handleFinalizePlan}
            onPausePlan={handleFinalizePlan}
            onRegenerate={() => setShowPlanReveal(false)}
            onDeleteSurveyData={async () => {
              await deleteAllOnboardingDataWithRemote(userId, userEmail);
              setAnswers(DEFAULT_ONBOARDING_ANSWERS);
              setShowPlanReveal(false);
              toast.success("Survey data deleted");
              navigate({ to: "/" });
            }}
          />
        ) : (
          <div className="mx-auto w-full max-w-2xl">
            <AnimatePresence mode="wait" custom={dir}>
              <motion.div
                key={currentStep.id}
                initial={prefersReducedMotion ? false : { opacity: 0.01, x: dir * 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -dir * 24 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-6"
              >
                {/* Question Header */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="subtle" size="sm">
                      {currentStep.section}
                    </Badge>
                    {currentStep.optional && (
                      <span className="text-[11px] font-medium text-text-muted">
                        Optional
                      </span>
                    )}
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-text">
                    {currentStep.title}
                  </h1>
                  <p className="text-sm text-text-muted">{currentStep.why}</p>
                </div>

                {/* Q1: Goal Reason */}
                {currentStep.id === "goal" && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {GOAL_REASONS.map((opt, idx) => {
                      const Icon = opt.Icon;
                      const selected = answers.goalReason === opt.id;
                      return (
                        <motion.button
                          key={opt.id}
                          type="button"
                          whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                          onClick={() => updateAnswers({ goalReason: opt.id })}
                          className={cn(
                            "relative flex min-h-[76px] items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            selected
                              ? "border-primary bg-primary/10 shadow-xs"
                              : "border-border bg-surface hover:border-primary/40",
                          )}
                        >
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-primary">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5 pr-5">
                            <p className="text-sm font-bold text-text">{opt.label}</p>
                            <p className="text-xs text-text-muted">{opt.desc}</p>
                          </div>
                          <span className="absolute right-3 top-3 text-[10px] font-semibold text-text-muted">
                            {selected ? (
                              <CheckCircleFill className="h-4 w-4 text-primary" />
                            ) : (
                              `${idx + 1}`
                            )}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                )}

                {/* Q2: Target Role (searchable card grid) */}
                {currentStep.id === "role" && (
                  <div className="space-y-4">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
                      <Input
                        value={roleQuery}
                        onChange={(e) => setRoleQuery(e.target.value)}
                        placeholder="Search roles (e.g. Frontend, Data, Mobile)..."
                        className="pl-10 rounded-xl"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {filteredRoles.map((r) => {
                        const Icon = r.Icon;
                        const selected = answers.targetRole === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => updateAnswers({ targetRole: r.id })}
                            className={cn(
                              "flex min-h-[68px] items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer",
                              selected
                                ? "border-primary bg-primary/10"
                                : "border-border bg-surface hover:border-primary/40",
                            )}
                          >
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-primary">
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-bold text-text">{r.id}</p>
                              <p className="text-xs text-text-muted line-clamp-1">{r.desc}</p>
                            </div>
                            {selected && <CheckCircleFill className="h-4 w-4 text-primary shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {answers.targetRole === "Other" && (
                      <div className="space-y-1.5 pt-1">
                        <label htmlFor="other-role-input" className="text-xs font-semibold text-text">
                          What role are you targeting?
                        </label>
                        <Input
                          id="other-role-input"
                          value={answers.otherRoleText || ""}
                          onChange={(e) => updateAnswers({ otherRoleText: e.target.value })}
                          placeholder="e.g., Security Analyst, Embedded Engineer, Game Developer"
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Q2b: Role Finder sub-quiz if Not sure yet */}
                {currentStep.id === "role_finder" && (
                  <div className="space-y-3">
                    {ROLE_FINDER_PROMPTS.map((item) => {
                      const active = answers.undecidedInterestCue === item.cue;
                      return (
                        <button
                          key={item.cue}
                          type="button"
                          onClick={() => updateAnswers({ undecidedInterestCue: item.cue })}
                          className={cn(
                            "flex w-full min-h-[58px] items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors cursor-pointer",
                            active
                              ? "border-primary bg-primary/10"
                              : "border-border bg-surface hover:border-primary/40",
                          )}
                        >
                          <div>
                            <p className="text-sm font-bold text-text">{item.label}</p>
                            <p className="text-xs text-text-muted">Suggests: {item.suggests}</p>
                          </div>
                          {active && <CheckCircleFill className="h-4 w-4 text-primary shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Q3: Deadline */}
                {currentStep.id === "deadline" && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {DEADLINES.map((d, idx) => {
                      const active = answers.deadline === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => updateAnswers({ deadline: d.id })}
                          className={cn(
                            "flex min-h-[72px] items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-colors cursor-pointer",
                            active
                              ? "border-primary bg-primary/10"
                              : "border-border bg-surface hover:border-primary/40",
                          )}
                        >
                          <div>
                            <p className="text-sm font-bold text-text">{d.label}</p>
                            <p className="text-xs text-text-muted mt-0.5">{d.desc}</p>
                          </div>
                          <span className="text-xs text-text-muted">
                            {active ? <CheckCircleFill className="h-4 w-4 text-primary" /> : idx + 1}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Q4: Interests (max 5 visual chips) */}
                {currentStep.id === "interests" && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2.5">
                      {INTEREST_CHIPS.map((chip, idx) => {
                        const active = answers.interests.includes(chip);
                        return (
                          <motion.button
                            key={chip}
                            type="button"
                            whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                            onClick={() => {
                              if (!active && answers.interests.length >= 5) {
                                toast.info("Choose up to 5 interests");
                                return;
                              }
                              updateAnswers({
                                interests: active
                                  ? answers.interests.filter((c) => c !== chip)
                                  : [...answers.interests, chip],
                              });
                            }}
                            className={cn(
                              "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer",
                              active
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-surface text-text hover:border-primary/40",
                            )}
                          >
                            <span>{idx + 1}. {chip}</span>
                            {active && <CheckCircleFill className="h-3.5 w-3.5" />}
                          </motion.button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-text-muted">
                      Selected {answers.interests.length} of 5
                    </p>
                  </div>
                )}

                {/* Q5: Learning Styles */}
                {currentStep.id === "learning_styles" && (
                  <div className="space-y-2.5">
                    {LEARNING_STYLES.map((st) => {
                      const Icon = st.Icon;
                      const active = answers.learningStyles.includes(st.id);
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            updateAnswers({
                              learningStyles: active
                                ? answers.learningStyles.filter((x) => x !== st.id)
                                : [...answers.learningStyles, st.id],
                            });
                          }}
                          className={cn(
                            "flex w-full min-h-[58px] items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer",
                            active
                              ? "border-primary bg-primary/10"
                              : "border-border bg-surface hover:border-primary/40",
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-primary">
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <p className="text-sm font-bold text-text">{st.label}</p>
                              <p className="text-xs text-text-muted">{st.desc}</p>
                            </div>
                          </div>
                          {active && <CheckCircleFill className="h-4 w-4 text-primary shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Q6: Blockers */}
                {currentStep.id === "blockers" && (
                  <div className="space-y-2.5">
                    {BLOCKERS.map((b) => {
                      const active = answers.blockers.includes(b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() =>
                            updateAnswers({
                              blockers: active
                                ? answers.blockers.filter((x) => x !== b.id)
                                : [...answers.blockers, b.id],
                            })
                          }
                          className={cn(
                            "flex w-full min-h-[56px] items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer",
                            active
                              ? "border-primary bg-primary/10"
                              : "border-border bg-surface hover:border-primary/40",
                          )}
                        >
                          <div>
                            <p className="text-sm font-bold text-text">{b.label}</p>
                            <p className="text-xs text-text-muted">{b.hint}</p>
                          </div>
                          {active && <CheckCircleFill className="h-4 w-4 text-primary shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Q7: Already built or tried + optional GitHub/Portfolio links */}
                {currentStep.id === "built_before" && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {BUILT_BEFORE_OPTIONS.map((opt) => {
                        const active = answers.builtBefore.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              if (opt.id === "nothing") {
                                updateAnswers({ builtBefore: active ? [] : ["nothing"] });
                                return;
                              }
                              const withoutNothing = answers.builtBefore.filter((x) => x !== "nothing");
                              updateAnswers({
                                builtBefore: active
                                  ? withoutNothing.filter((x) => x !== opt.id)
                                  : [...withoutNothing, opt.id],
                              });
                            }}
                            className={cn(
                              "flex min-h-[50px] items-center justify-between rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors cursor-pointer",
                              active
                                ? "border-primary bg-primary/10 text-text"
                                : "border-border bg-surface text-text hover:border-primary/40",
                            )}
                          >
                            <span>{opt.label}</span>
                            {active && <CheckCircleFill className="h-4 w-4 text-primary shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-2xl border border-border bg-surface-2/40 p-4">
                      <div className="space-y-1.5">
                        <label htmlFor="ob-github" className="text-xs font-semibold text-text">
                          GitHub URL (optional)
                        </label>
                        <Input
                          id="ob-github"
                          placeholder="https://github.com/username"
                          value={answers.githubUrl || ""}
                          onChange={(e) => {
                            const v = e.target.value;
                            updateAnswers({ githubUrl: v });
                            setUrlErrors((u) => ({ ...u, github: null }));
                          }}
                          onBlur={() =>
                            setUrlErrors((u) => ({
                              ...u,
                              github: validateOptionalUrl(answers.githubUrl || ""),
                            }))
                          }
                        />
                        {urlErrors.github && (
                          <p className="text-xs text-danger">{urlErrors.github}</p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="ob-portfolio" className="text-xs font-semibold text-text">
                          Portfolio / deployed URL (optional)
                        </label>
                        <Input
                          id="ob-portfolio"
                          placeholder="https://yoursite.dev"
                          value={answers.portfolioUrl || ""}
                          onChange={(e) => {
                            const v = e.target.value;
                            updateAnswers({ portfolioUrl: v });
                            setUrlErrors((u) => ({ ...u, portfolio: null }));
                          }}
                          onBlur={() =>
                            setUrlErrors((u) => ({
                              ...u,
                              portfolio: validateOptionalUrl(answers.portfolioUrl || ""),
                            }))
                          }
                        />
                        {urlErrors.portfolio && (
                          <p className="text-xs text-danger">{urlErrors.portfolio}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Q8: Role Skill Map Grid with 4-level Segmented Control */}
                {currentStep.id === "skill_map" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/50 px-3.5 py-2.5 text-xs">
                      <span className="text-text-muted">
                        Not sure how to rate yourself? Take a 2-minute check instead.
                      </span>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => goNext(true)}
                        className="rounded-lg"
                      >
                        Skip, test me instead
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {roleSkills.map((rs) => {
                        const label = SKILL_NAME_BY_ID[rs.skillId] || rs.skillId;
                        const currentVal = answers.skillLevels[rs.skillId]?.level ?? 0;
                        return (
                          <div
                            key={rs.skillId}
                            className="flex flex-col gap-2.5 rounded-2xl border border-border bg-surface p-3.5 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="text-sm font-bold text-text">{label}</p>
                              <p className="text-[11px] text-text-muted">
                                Role target:{" "}
                                {SKILL_LEVEL_LABELS[rs.requiredLevel]?.short || "Comfortable"}
                              </p>
                            </div>

                            <div className="grid grid-cols-4 gap-1 rounded-xl bg-surface-2 p-1">
                              {SKILL_LEVEL_LABELS.map((lvl) => {
                                const active = currentVal === lvl.value;
                                return (
                                  <Tooltip key={lvl.value}>
                                    <TooltipTrigger asChild>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateAnswers({
                                            skillLevels: {
                                              ...answers.skillLevels,
                                              [rs.skillId]: {
                                                skillId: rs.skillId,
                                                level: lvl.value,
                                                source: "self",
                                              },
                                            },
                                          })
                                        }
                                        className={cn(
                                          "min-h-[36px] rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                                          active
                                            ? "bg-primary text-primary-foreground shadow-xs"
                                            : "text-text-muted hover:text-text",
                                        )}
                                      >
                                        {lvl.short}
                                      </button>
                                    </TooltipTrigger>
                                    <TooltipContent side="top" className="max-w-[190px] text-center">
                                      {lvl.tip}
                                    </TooltipContent>
                                  </Tooltip>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Q9: Adaptive Placement Check */}
                {currentStep.id === "placement_check" && (
                  <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-4">
                    {placementSummary ? (
                      <div className="space-y-4 text-center py-3">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-success/15 text-success">
                          <Award className="h-6 w-6" />
                        </div>
                        <div className="space-y-1">
                          <h2 className="font-display text-lg font-bold text-text">
                            Baseline check complete
                          </h2>
                          <p className="text-sm text-text-muted">{placementSummary}</p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setPlacementRecords([]);
                            setPlacementAskedIds([]);
                            setPlacementDiff(2);
                            setPlacementSummary(null);
                          }}
                          className="rounded-xl"
                        >
                          Retake quick check
                        </Button>
                      </div>
                    ) : currentPlacementQuestion ? (
                      <>
                        <div className="flex items-center justify-between text-xs text-text-muted">
                          <span className="font-semibold text-primary">
                            Question {placementRecords.length + 1} of 6 ·{" "}
                            {SKILL_NAME_BY_ID[currentPlacementQuestion.skillId] ||
                              currentPlacementQuestion.domain}
                          </span>
                          <span>
                            {currentPlacementQuestion.difficulty === 1
                              ? "Foundations"
                              : currentPlacementQuestion.difficulty === 2
                                ? "Intermediate"
                                : "Advanced"}
                          </span>
                        </div>

                        <p className="font-display text-base sm:text-lg font-bold text-text leading-snug">
                          {currentPlacementQuestion.question}
                        </p>

                        <div className="space-y-2">
                          {currentPlacementQuestion.options.map((opt, oIdx) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handlePlacementChoice(oIdx)}
                              className="flex w-full min-h-[48px] items-center gap-3 rounded-xl border border-border bg-surface-2/40 px-4 py-2.5 text-left text-sm font-medium text-text hover:border-primary hover:bg-primary/8 cursor-pointer"
                            >
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-xs font-bold text-text-muted">
                                {oIdx + 1}
                              </span>
                              <span>{opt}</span>
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => handlePlacementChoice(-1)}
                            className="flex w-full min-h-[44px] items-center gap-3 rounded-xl border border-dashed border-border px-4 py-2 text-left text-xs font-semibold text-text-muted hover:text-text cursor-pointer"
                          >
                            <span>{currentPlacementQuestion.options.length + 1}. I don't know yet (no penalty)</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-text-muted">
                        All placement questions answered. Click Continue below.
                      </p>
                    )}
                  </div>
                )}

                {/* Q10: Weekly Hours Slider + Presets */}
                {currentStep.id === "hours" && (
                  <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm space-y-5">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="font-display text-3xl font-extrabold text-primary tabular-nums">
                          {answers.hoursPerWeek} hours
                        </span>
                        <span className="ml-1.5 text-sm text-text-muted">/ week</span>
                      </div>
                      <span className="text-xs font-semibold text-text-muted">
                        about {Math.round((answers.hoursPerWeek * 60) / 7)} minutes a day
                      </span>
                    </div>

                    <Slider
                      min={2}
                      max={20}
                      step={1}
                      value={[answers.hoursPerWeek]}
                      onValueChange={([v]) => updateAnswers({ hoursPerWeek: v })}
                      aria-label="Weekly study commitment"
                    />

                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { val: 2, label: "2 hrs", note: "Light" },
                        { val: 5, label: "5 hrs", note: "Steady" },
                        { val: 10, label: "10 hrs", note: "Focused" },
                        { val: 15, label: "15+ hrs", note: "Intensive" },
                      ].map((p) => (
                        <button
                          key={p.val}
                          type="button"
                          onClick={() => updateAnswers({ hoursPerWeek: p.val })}
                          className={cn(
                            "min-h-[52px] rounded-xl border p-2 text-center transition-colors cursor-pointer",
                            answers.hoursPerWeek === p.val
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border bg-surface-2/40 text-text hover:border-primary/40",
                          )}
                        >
                          <p className="text-xs font-bold">{p.label}</p>
                          <p className="text-[10px] text-text-muted">{p.note}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Q11: Preferred Days & Times */}
                {currentStep.id === "schedule_slots" && (
                  <div className="space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-sm">
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
                        Preferred days
                      </p>
                      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                        {DAYS.map((day) => {
                          const active = answers.preferredDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() =>
                                updateAnswers({
                                  preferredDays: active
                                    ? answers.preferredDays.filter((d) => d !== day)
                                    : [...answers.preferredDays, day],
                                })
                              }
                              className={cn(
                                "min-h-[44px] rounded-xl border text-xs font-bold transition-colors cursor-pointer",
                                active
                                  ? "border-primary bg-primary text-primary-foreground"
                                  : "border-border bg-surface-2/40 text-text hover:border-primary/40",
                              )}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
                        Preferred times of day
                      </p>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {TIMES.map((tm) => {
                          const active = answers.preferredTimes.includes(tm);
                          return (
                            <button
                              key={tm}
                              type="button"
                              onClick={() =>
                                updateAnswers({
                                  preferredTimes: active
                                    ? answers.preferredTimes.filter((t) => t !== tm)
                                    : [...answers.preferredTimes, tm],
                                })
                              }
                              className={cn(
                                "min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer",
                                active
                                  ? "border-primary bg-primary/12 text-primary"
                                  : "border-border bg-surface-2/40 text-text hover:border-primary/40",
                              )}
                            >
                              {tm}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Q12: Session Length + Privacy Notice */}
                {currentStep.id === "session_length" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {SESSION_LENGTHS.map((s, idx) => {
                        const active = answers.sessionLength === s.value;
                        return (
                          <button
                            key={String(s.value)}
                            type="button"
                            onClick={() => updateAnswers({ sessionLength: s.value })}
                            className={cn(
                              "flex min-h-[68px] items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors cursor-pointer",
                              active
                                ? "border-primary bg-primary/10"
                                : "border-border bg-surface hover:border-primary/40",
                            )}
                          >
                            <div>
                              <p className="text-sm font-bold text-text">{s.label}</p>
                              <p className="text-xs text-text-muted">{s.desc}</p>
                            </div>
                            <span className="text-xs text-text-muted">
                              {active ? <CheckCircleFill className="h-4 w-4 text-primary" /> : idx + 1}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <p className="rounded-xl border border-border bg-surface-2/40 px-4 py-3 text-xs text-text-muted leading-relaxed">
                      What we save: only your pathway goal, ratings, and weekly availability to pick real courses from our catalog. You can edit or delete this data anytime in Profile settings.
                    </p>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* Sticky Bottom Controls Bar (shown during questions) */}
      {!showPlanReveal && (
        <footer className="sticky bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">
          <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={safeStepIdx === 0}
              onClick={goBack}
              className="min-h-[44px] rounded-xl gap-1.5"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>

            <div className="flex items-center gap-2">
              {currentStep.optional && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => goNext(true)}
                  className="min-h-[44px] rounded-xl text-xs font-semibold text-text-muted"
                >
                  Skip
                </Button>
              )}
              <Button
                type="button"
                disabled={!canAdvanceCurrent}
                onClick={() => goNext(false)}
                className="min-h-[44px] rounded-xl px-6 font-bold gap-1.5"
              >
                <span>
                  {safeStepIdx === steps.length - 1 ? "Build my plan" : "Continue"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
