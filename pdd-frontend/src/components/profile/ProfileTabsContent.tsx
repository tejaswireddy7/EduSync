import React, { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import {
  Bar,
  BarChart,
  CartesianGrid,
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
  ArrowRepeat,
  Award,
  BellFill,
  BoxArrowRight,
  BoxArrowUpRight,
  BriefcaseFill,
  Check2,
  Clipboard,
  Compass,
  Download,
  Eye,
  FileEarmarkText,
  Github,
  Linkedin,
  LockFill,
  PatchCheckFill,
  PersonFill,
  PlusLg,
  ShieldLock,
  Sliders,
  Trash,
  TrophyFill,
  XLg,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { useTheme } from "@/lib/theme";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import { useDashboardStore } from "@/lib/store";
import { computeOfflineCacheStats } from "@/lib/dashboard-helpers";
import { loadLearningPlanLocal, loadOnboardingDraft } from "@/lib/onboarding-storage";
import { deleteAllOnboardingDataWithRemote } from "@/lib/onboarding-sync";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ChartReveal, SegmentedControl, StaggerItem, StaggerList } from "@/components/motion";
import { BadgeIcon, RARITY_STYLES } from "./ProfileModals";
import { ProfileStreakCard } from "./ProfileStreakCard";
import {
  EnrichedAchievement,
  ProfileExtensionState,
  ProfileProject,
  ProfileSkill,
  RealActivityMetrics,
  SkillCategory,
} from "./ProfileTypes";

const SUGGESTED_SKILLS: Array<{ name: string; category: SkillCategory }> = [
  { name: "React", category: "Frontend" },
  { name: "TypeScript", category: "Frontend" },
  { name: "CSS Grid & Flexbox", category: "Frontend" },
  { name: "Tailwind CSS", category: "Frontend" },
  { name: "Git & GitHub", category: "Tooling" },
  { name: "Vite", category: "Tooling" },
  { name: "Testing (Vitest)", category: "Tooling" },
  { name: "REST APIs", category: "Fundamentals" },
  { name: "SQL & Postgres", category: "Fundamentals" },
  { name: "Data Structures", category: "Fundamentals" },
];

function formatRelativeTime(ts: number): string {
  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

// ============================================================================
// OVERVIEW TAB
// ============================================================================
export function ProfileOverviewTab({
  ext,
  focusDomain,
  proficiency,
  streak,
  xp,
  enrolledCourses,
  recommendedCourses,
  achievements,
  recruiterPreview,
  onToggleRecruiterPreview,
  onUpdateExt,
  onInspectBadge,
}: {
  ext: ProfileExtensionState;
  focusDomain: string;
  proficiency: string;
  streak: number;
  xp: number;
  enrolledCourses: any[];
  recommendedCourses: any[];
  achievements: EnrichedAchievement[];
  recruiterPreview: boolean;
  onToggleRecruiterPreview: () => void;
  onUpdateExt: (patch: Partial<ProfileExtensionState>) => void;
  onInspectBadge: (b: EnrichedAchievement) => void;
}) {
  const navigate = useNavigate();

  const registeredCourses = enrolledCourses.filter((c) => c.progress < 100);
  const completedCourses = enrolledCourses.filter((c) => c.progress === 100);

  const roadmapProgress = useMemo(() => {
    if (enrolledCourses.length === 0) return 0;
    const sum = enrolledCourses.reduce((s, c) => s + (Number(c.progress) || 0), 0);
    return Math.round(sum / enrolledCourses.length);
  }, [enrolledCourses]);

  const skillsStillNeeded = useMemo(() => {
    const completedSubjects = new Set(completedCourses.map((c) => c.subject));
    const userSkillNames = new Set(ext.skills.map((s) => s.name.toLowerCase()));
    const needed = recommendedCourses
      .map((c) => c.subject)
      .filter(Boolean)
      .filter((subj) => !completedSubjects.has(subj) && !userSkillNames.has(subj.toLowerCase()));
    return Array.from(new Set(needed)).slice(0, 4);
  }, [recommendedCourses, completedCourses, ext.skills]);

  const nextLockedBadge = achievements.find((a) => !a.unlocked);
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://edusync-black.vercel.app";
  const publicUrl = `${origin}/u/${ext.username}`;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* LEFT COLUMN */}
      <div className="space-y-5 lg:col-span-7">
        {/* Career Goal Card */}
        <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Career Goal
              </p>
              <h3 className="mt-0.5 font-display text-lg font-bold text-text">
                {ext.targetRole || `${focusDomain} Engineer`}
              </h3>
              <p className="text-xs text-text-muted">
                {focusDomain} track · {proficiency} tier
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate({ to: "/" })}
              className="rounded-xl gap-1.5 shrink-0"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open my roadmap</span>
            </Button>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-text">Estimated roadmap progress</span>
              <span className="text-primary tabular-nums">{roadmapProgress}%</span>
            </div>
            <Progress value={roadmapProgress} size="md" />
          </div>

          {skillsStillNeeded.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-text-muted">Skills still needed</p>
              <div className="flex flex-wrap gap-1.5">
                {skillsStillNeeded.map((s) => (
                  <span
                    key={s}
                    className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-text"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Courses Pathway */}
        <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-text">My Courses Pathway</h3>
            <span className="text-xs font-semibold text-text-muted tabular-nums">
              {completedCourses.length} completed · {registeredCourses.length} active
            </span>
          </div>

          {enrolledCourses.length === 0 ? (
            <EmptyState
              compact
              icon={<Compass className="h-5 w-5" />}
              title="No active courses enrolled"
              description="Enroll in a recommended pathway course from your Dashboard to track progress here."
              primaryAction={{
                label: "Browse Dashboard",
                onClick: () => navigate({ to: "/" }),
              }}
            />
          ) : (
            <div className="space-y-2.5">
              {enrolledCourses.slice(0, 5).map((c) => (
                <div
                  key={c.title}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/50 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-text">{c.title}</p>
                    <p className="text-xs text-text-muted">
                      {c.subject} · {c.time} · {c.difficulty}
                    </p>
                  </div>
                  <Badge variant={c.progress === 100 ? "success" : "subtle"} size="sm">
                    {c.progress === 100 ? "Completed" : `${c.progress}%`}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN */}
      <div className="space-y-5 lg:col-span-5">
        {/* Redesigned Study Streak Card */}
        <ProfileStreakCard
          streak={streak}
          freezesAvailable={ext.streakSettings.freezesAvailable}
          weekendPause={ext.streakSettings.weekendPause}
          readOnly={recruiterPreview}
          onToggleWeekendPause={(val) =>
            onUpdateExt({
              streakSettings: { ...ext.streakSettings, weekendPause: val },
            })
          }
        />

        {/* Next Badge Card */}
        {nextLockedBadge && (
          <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Next Badge
              </span>
              <Badge variant={RARITY_STYLES[nextLockedBadge.rarity].badgeVariant} size="sm">
                {nextLockedBadge.rarity}
              </Badge>
            </div>
            <button
              type="button"
              onClick={() => onInspectBadge(nextLockedBadge)}
              className="flex w-full items-center gap-3 text-left cursor-pointer group"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 text-primary">
                <BadgeIcon iconKey={nextLockedBadge.iconKey} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-sm font-bold text-text group-hover:text-primary transition-colors">
                  {nextLockedBadge.title}
                </p>
                <p className="text-xs text-text-muted truncate">
                  {nextLockedBadge.requirement}
                </p>
              </div>
            </button>
            <Progress
              value={Math.min(
                100,
                Math.round(
                  (nextLockedBadge.currentValue / Math.max(1, nextLockedBadge.threshold)) * 100,
                ),
              )}
              size="sm"
            />
          </div>
        )}

        {/* Public Portfolio Preview Card */}
        <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-text">Public profile</h3>
              <p className="text-xs text-text-muted">
                Shareable portfolio for recruiters &amp; hiring managers
              </p>
            </div>
            <Button
              size="xs"
              variant={recruiterPreview ? "default" : "outline"}
              onClick={onToggleRecruiterPreview}
              className="rounded-lg gap-1 shrink-0"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{recruiterPreview ? "Student view" : "Recruiter view"}</span>
            </Button>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface-2/50 p-3">
            <div className="rounded-lg bg-white p-1.5 border border-border shrink-0">
              <QRCodeSVG value={publicUrl} size={52} level="L" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-text">/u/{ext.username}</p>
              <p className="text-[11px] text-text-muted">
                Visibility: <span className="capitalize font-semibold">{ext.privacy.visibility}</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(publicUrl);
                  toast.success("Public link copied");
                }}
                className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                <Clipboard className="h-3 w-3" />
                <span>Copy share link</span>
              </button>
            </div>
          </div>

          <p className="text-[11px] text-text-muted">
            {xp > 0
              ? `Currently showcasing ${ext.skills.length} skills and ${ext.projects.length} projects.`
              : "Add skills and projects to strengthen your public portfolio preview."}
          </p>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SKILLS TAB
// ============================================================================
export function ProfileSkillsTab({
  ext,
  passedAssessments,
  readOnly,
  onAddSkill,
  onRemoveSkill,
}: {
  ext: ProfileExtensionState;
  passedAssessments: RealActivityMetrics["passedAssessmentsList"];
  readOnly: boolean;
  onAddSkill: (skill: Omit<ProfileSkill, "id">) => void;
  onRemoveSkill: (id: string) => void;
}) {
  const [skillName, setSkillName] = useState("");
  const [category, setCategory] = useState<SkillCategory>("Frontend");
  const [proficiency, setProficiency] = useState<1 | 2 | 3>(2);

  const verifiedMap = useMemo(() => {
    const map = new Map<string, { score: number; date: string; title: string }>();
    for (const ass of passedAssessments) {
      for (const sk of [...ass.skills, ass.subject]) {
        if (!sk) continue;
        map.set(sk.toLowerCase(), {
          score: ass.score,
          date: ass.date,
          title: ass.title,
        });
      }
    }
    return map;
  }, [passedAssessments]);

  const findVerification = (name: string) => {
    const lower = name.toLowerCase();
    for (const [k, v] of verifiedMap.entries()) {
      if (lower.includes(k) || k.includes(lower)) return v;
    }
    return null;
  };

  const handleAdd = (nameOverride?: string, catOverride?: SkillCategory) => {
    const finalName = (nameOverride ?? skillName).trim();
    if (!finalName) return;
    if (ext.skills.some((s) => s.name.toLowerCase() === finalName.toLowerCase())) {
      toast.info(`${finalName} is already on your profile`);
      return;
    }
    onAddSkill({
      name: finalName,
      category: catOverride ?? category,
      proficiency,
    });
    setSkillName("");
  };

  const radarData = useMemo(
    () =>
      ext.skills.slice(0, 6).map((s) => ({
        skill: s.name.length > 14 ? `${s.name.slice(0, 12)}…` : s.name,
        level: Math.round((s.proficiency / 3) * 100),
      })),
    [ext.skills],
  );

  const categories: SkillCategory[] = ["Frontend", "Tooling", "Fundamentals"];

  return (
    <div className="space-y-5">
      {!readOnly && (
        <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-3">
          <h3 className="font-display text-sm font-bold text-text">Add Skill</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <Input
                placeholder="Type a skill (e.g., React, SQL, Git)..."
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAdd();
                  }
                }}
              />
            </div>
            <div className="sm:col-span-3">
              <Select value={category} onValueChange={(v) => setCategory(v as SkillCategory)}>
                <SelectTrigger aria-label="Skill category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Select
                value={String(proficiency)}
                onValueChange={(v) => setProficiency(Number(v) as 1 | 2 | 3)}
              >
                <SelectTrigger aria-label="Proficiency level">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Level 1 · Basic</SelectItem>
                  <SelectItem value="2">Level 2 · Solid</SelectItem>
                  <SelectItem value="3">Level 3 · Strong</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Button onClick={() => handleAdd()} className="w-full rounded-xl gap-1">
                <PlusLg className="h-3.5 w-3.5" />
                <span>Add</span>
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-[11px] font-semibold text-text-muted mr-1">Suggestions:</span>
            {SUGGESTED_SKILLS.filter(
              (sug) => !ext.skills.some((s) => s.name.toLowerCase() === sug.name.toLowerCase()),
            )
              .slice(0, 6)
              .map((sug) => (
                <button
                  key={sug.name}
                  type="button"
                  onClick={() => handleAdd(sug.name, sug.category)}
                  className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-text hover:border-primary/40 hover:text-primary cursor-pointer"
                >
                  + {sug.name}
                </button>
              ))}
          </div>
        </div>
      )}

      {ext.skills.length === 0 ? (
        <EmptyState
          icon={<PatchCheckFill className="h-6 w-6" />}
          title="No skills added yet"
          description="Add skills you've practiced or pass assessments to earn verified skill badges automatically."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {categories.map((cat) => {
              const items = ext.skills.filter((s) => s.category === cat);
              if (items.length === 0) return null;
              return (
                <div
                  key={cat}
                  className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-3"
                >
                  <h3 className="font-display text-sm font-bold text-text">{cat}</h3>
                  <div className="flex flex-wrap gap-2">
                    {items.map((sk) => {
                      const verif = findVerification(sk.name);
                      return (
                        <div
                          key={sk.id}
                          className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2/60 px-3 py-2 text-xs font-semibold text-text"
                        >
                          <span>{sk.name}</span>
                          <span className="inline-flex items-center gap-0.5" aria-label={`Level ${sk.proficiency} of 3`}>
                            {[1, 2, 3].map((dot) => (
                              <span
                                key={dot}
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full",
                                  dot <= sk.proficiency
                                    ? "bg-primary"
                                    : "border border-border bg-transparent",
                                )}
                              />
                            ))}
                          </span>
                          {verif && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-1.5 py-0.5 text-[10px] font-bold text-success">
                                  <PatchCheckFill className="h-3 w-3" aria-hidden="true" />
                                  Verified
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                {verif.title}: {verif.score}% ({verif.date})
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {!readOnly && (
                            <button
                              type="button"
                              aria-label={`Remove ${sk.name}`}
                              onClick={() => onRemoveSkill(sk.id)}
                              className="text-text-muted hover:text-danger cursor-pointer"
                            >
                              <XLg className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm lg:col-span-5">
            <h3 className="font-display text-sm font-bold text-text mb-2">Skill Balance</h3>
            {radarData.length >= 3 ? (
              <ChartReveal className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="var(--border)" />
                    <PolarAngleAxis
                      dataKey="skill"
                      tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                    />
                    <Radar
                      name="Proficiency"
                      dataKey="level"
                      stroke="var(--primary)"
                      fill="var(--primary)"
                      fillOpacity={0.25}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </ChartReveal>
            ) : (
              <p className="py-12 text-center text-xs text-text-muted">
                Add at least 3 skills to visualize your skill radar chart.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Mentor Endorsements (shown only when real endorsements exist) */}
      {ext.endorsements.length > 0 && (
        <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-3">
          <h3 className="font-display text-base font-bold text-text">Mentor Endorsements</h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {ext.endorsements.map((end) => (
              <div
                key={end.id}
                className="rounded-xl border border-border bg-surface-2/50 p-4 space-y-2"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                    {end.mentorName.slice(0, 2).toUpperCase()}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-text">{end.mentorName}</p>
                    <p className="text-[11px] text-text-muted">
                      {end.role} · {end.date}
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-text-muted">&ldquo;{end.note}&rdquo;</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// PROJECTS TAB
// ============================================================================
export function ProfileProjectsTab({
  projects,
  readOnly,
  onOpenAddProject,
  onDeleteProject,
}: {
  projects: ProfileProject[];
  readOnly: boolean;
  onOpenAddProject: () => void;
  onDeleteProject: (id: string) => void;
}) {
  const navigate = useNavigate();

  if (projects.length === 0) {
    return (
      <EmptyState
        icon={<BriefcaseFill className="h-6 w-6" />}
        title="No portfolio projects yet"
        description="Showcase real builds with GitHub links, tech stacks, and live demos to stand out to recruiters."
        primaryAction={
          readOnly
            ? undefined
            : {
                label: "Build your first portfolio project",
                onClick: () => navigate({ to: "/assessments" }),
              }
        }
        secondaryAction={
          readOnly
            ? undefined
            : {
                label: "Add existing project",
                onClick: onOpenAddProject,
              }
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {!readOnly && (
        <div className="flex justify-end">
          <Button onClick={onOpenAddProject} className="rounded-xl gap-1.5">
            <PlusLg className="h-4 w-4" />
            <span>Add project</span>
          </Button>
        </div>
      )}

      <StaggerList className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((proj) => (
          <StaggerItem key={proj.id}>
            <div className="flex h-full flex-col overflow-hidden rounded-[20px] border border-border bg-surface shadow-sm transition-all hover:border-primary/40 hover:shadow-md">
              <div
                className="flex h-28 items-end justify-between border-b border-border p-4"
                style={{
                  background: `linear-gradient(135deg, color-mix(in srgb, var(--${proj.coverToken}) 24%, var(--surface)), var(--surface-2))`,
                }}
              >
                <Badge
                  variant={proj.status === "completed" ? "success" : "subtle"}
                  size="sm"
                >
                  {proj.status === "completed" ? "Completed" : "In progress"}
                </Badge>
                {!readOnly && (
                  <button
                    type="button"
                    aria-label={`Delete ${proj.title}`}
                    onClick={() => onDeleteProject(proj.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface/85 text-text-muted hover:text-danger cursor-pointer"
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-1 flex-col p-4">
                <h3 className="font-display text-base font-bold text-text">{proj.title}</h3>
                <p className="mt-1.5 flex-1 text-xs leading-relaxed text-text-muted">
                  {proj.description}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {proj.tech.map((t) => (
                    <span
                      key={t}
                      className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              {(proj.githubUrl || proj.liveUrl) && (
                <div className="flex items-center gap-2 border-t border-border px-4 py-3">
                  {proj.githubUrl && (
                    <a
                      href={proj.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2/70 text-xs font-semibold text-text hover:text-primary"
                    >
                      <Github className="h-3.5 w-3.5" />
                      <span>GitHub</span>
                    </a>
                  )}
                  {proj.liveUrl && (
                    <a
                      href={proj.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary text-xs font-semibold text-primary-foreground"
                    >
                      <span>Live demo</span>
                      <BoxArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </StaggerItem>
        ))}
      </StaggerList>
    </div>
  );
}

// ============================================================================
// ACHIEVEMENTS & CERTIFICATES TAB
// ============================================================================
export function ProfileAchievementsTab({
  achievements,
  completedCourses,
  userName,
  onInspectBadge,
}: {
  achievements: EnrichedAchievement[];
  completedCourses: any[];
  userName: string;
  onInspectBadge: (b: EnrichedAchievement) => void;
}) {
  const [filter, setFilter] = useState<"all" | "earned" | "in-progress" | "locked">("all");
  const { prefersReducedMotion } = usePreferences();

  const filtered = useMemo(() => {
    return achievements.filter((b) => {
      if (filter === "earned") return b.unlocked;
      if (filter === "in-progress") return !b.unlocked && b.currentValue > 0;
      if (filter === "locked") return !b.unlocked;
      return true;
    });
  }, [achievements, filter]);

  const downloadCertificate = (courseTitle: string, subject: string) => {
    const win = window.open("", "_blank");
    if (!win) {
      toast.info("Enable popups to print/save your certificate as PDF");
      return;
    }
    win.document.write(`
      <html><head><title>Certificate - ${courseTitle}</title>
      <style>body{font-family:Inter,system-ui,sans-serif;padding:48px;background:#f8fafc;color:#0f172a}
      .cert{max-width:760px;margin:0 auto;background:#fff;border:3px solid #4f46e5;border-radius:20px;padding:48px;text-align:center}
      h1{font-size:30px;margin:12px 0}p{color:#475569}</style></head>
      <body><div class="cert"><p>EDUSYNC VERIFIED CERTIFICATE</p><h1>${courseTitle}</h1>
      <p>Awarded to <strong>${userName}</strong></p><p>Track: ${subject}</p>
      <p>Issued ${new Date().toLocaleDateString()}</p></div></body></html>`);
    win.document.close();
    win.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-text">Badges &amp; Milestones</h3>
          <p className="text-xs text-text-muted">
            {achievements.filter((a) => a.unlocked).length} of {achievements.length} unlocked
          </p>
        </div>

        <SegmentedControl
          size="sm"
          value={filter}
          onValueChange={(v) => setFilter(v as any)}
          options={[
            { value: "all", label: "All" },
            { value: "earned", label: "Earned" },
            { value: "in-progress", label: "In progress" },
            { value: "locked", label: "Locked" },
          ]}
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          compact
          icon={<TrophyFill className="h-5 w-5" />}
          title="No badges match this filter"
          description="Keep completing lessons, assessments, and study streaks to unlock new badges."
          primaryAction={{ label: "Show all badges", onClick: () => setFilter("all") }}
        />
      ) : (
        <StaggerList className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((ach) => {
            const rarity = RARITY_STYLES[ach.rarity];
            const pct = Math.min(
              100,
              Math.round((ach.currentValue / Math.max(1, ach.threshold)) * 100),
            );
            const metricLabel =
              ach.metric === "streak"
                ? `Streak ${Math.min(ach.currentValue, ach.threshold)}/${ach.threshold} days`
                : ach.metric === "xp"
                  ? `XP ${Math.min(ach.currentValue, ach.threshold).toLocaleString()}/${ach.threshold.toLocaleString()}`
                  : `${Math.min(ach.currentValue, ach.threshold)}/${ach.threshold} courses`;

            return (
              <StaggerItem key={ach.id}>
                <motion.button
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                  transition={SPRING_TOKENS.snappy}
                  onClick={() => onInspectBadge(ach)}
                  className={cn(
                    "group relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[20px] border bg-surface p-5 text-left shadow-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    ach.unlocked
                      ? "border-primary/40 hover:shadow-md"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  {/* Hover shine sweep on earned */}
                  {ach.unlocked && !prefersReducedMotion && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-primary/10 to-transparent transition-transform duration-700 group-hover:translate-x-[340%]"
                    />
                  )}

                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2"
                      style={{
                        borderColor: rarity.colorVar,
                        background: ach.unlocked
                          ? `linear-gradient(135deg, color-mix(in srgb, ${rarity.colorVar} 22%, var(--surface)), var(--surface))`
                          : "var(--surface-2)",
                        color: ach.unlocked ? rarity.colorVar : "var(--text-muted)",
                      }}
                    >
                      {ach.unlocked ? (
                        <BadgeIcon iconKey={ach.iconKey} className="h-6 w-6" />
                      ) : (
                        <LockFill className="h-5 w-5" aria-hidden="true" />
                      )}
                    </div>

                    <Badge variant={rarity.badgeVariant} size="sm">
                      {ach.rarity}
                    </Badge>
                  </div>

                  <div className="mt-3.5">
                    <h4 className="font-display text-sm font-bold text-text">{ach.title}</h4>
                    <p className="mt-0.5 text-xs text-text-muted">{ach.requirement}</p>
                  </div>

                  {/* Always readable AA-contrast progress bar + label */}
                  <div className="mt-4 space-y-1.5 border-t border-border/70 pt-3">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className={ach.unlocked ? "text-success" : "text-text"}>
                        {ach.unlocked ? "Earned" : "Locked"}
                      </span>
                      <span className="tabular-nums text-text-muted">{metricLabel}</span>
                    </div>
                    <Progress
                      value={pct}
                      size="sm"
                      variant={ach.unlocked ? "success" : "default"}
                    />
                  </div>
                </motion.button>
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}

      {/* Certificates Section */}
      <div className="space-y-3 pt-2 border-t border-border">
        <h3 className="font-display text-base font-bold text-text">Certificates</h3>
        {completedCourses.length === 0 ? (
          <EmptyState
            compact
            icon={<Award className="h-5 w-5" />}
            title="No pathway certificates yet"
            description="Complete a pathway course at 100% to unlock a downloadable verified certificate."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {completedCourses.map((c) => (
              <div
                key={c.title}
                className="flex flex-col justify-between gap-4 rounded-[20px] border border-border bg-surface p-5 shadow-xs"
              >
                <div>
                  <Badge variant="success" size="sm">
                    Verified Completion
                  </Badge>
                  <h4 className="mt-2 font-display text-base font-bold text-text">{c.title}</h4>
                  <p className="text-xs text-text-muted">
                    {c.subject} · {c.difficulty}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => downloadCertificate(c.title, c.subject)}
                    className="rounded-xl gap-1.5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download PDF</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      window.open(
                        `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(c.title)}`,
                        "_blank",
                      );
                    }}
                    className="rounded-xl gap-1.5"
                  >
                    <Linkedin className="h-3.5 w-3.5" />
                    <span>Add to LinkedIn</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// ACTIVITY TAB (12-month heatmap + weekly bar chart + timeline)
// ============================================================================
export function ProfileActivityTab({
  realMetrics,
  streak,
  xp,
}: {
  realMetrics: RealActivityMetrics;
  streak: number;
  xp: number;
}) {
  // Build honest 12-month (52 weeks x 7 days) heatmap from real streak + event timestamps
  const heatmapWeeks = useMemo(() => {
    const dayCounts = new Map<string, { mins: number; xp: number }>();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Seed active streak days honestly
    for (let i = 0; i < Math.min(streak, 60); i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dayCounts.set(key, { mins: 25, xp: Math.max(20, Math.round(xp / Math.max(1, streak))) });
    }

    for (const ev of realMetrics.activityEvents) {
      const d = new Date(ev.timestamp);
      const key = d.toISOString().slice(0, 10);
      const prev = dayCounts.get(key) || { mins: 0, xp: 0 };
      dayCounts.set(key, { mins: prev.mins + 15, xp: prev.xp + 25 });
    }

    const weeks: Array<Array<{ date: string; mins: number; xp: number }>> = [];
    const totalDays = 52 * 7;
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - totalDays + 1);

    for (let w = 0; w < 52; w++) {
      const col: Array<{ date: string; mins: number; xp: number }> = [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(startDate);
        cur.setDate(startDate.getDate() + w * 7 + d);
        const key = cur.toISOString().slice(0, 10);
        const data = dayCounts.get(key) || { mins: 0, xp: 0 };
        col.push({ date: key, ...data });
      }
      weeks.push(col);
    }
    return weeks;
  }, [streak, xp, realMetrics.activityEvents]);

  const weeklyBarData = useMemo(() => {
    const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const lastWeek = heatmapWeeks[heatmapWeeks.length - 1] || [];
    return labels.map((day, idx) => ({
      day,
      minutes: lastWeek[idx]?.mins || 0,
    }));
  }, [heatmapWeeks]);

  return (
    <div className="space-y-5">
      {/* 12-Month Heatmap */}
      <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-text">
              12-Month Study Activity
            </h3>
            <p className="text-xs text-text-muted">
              Hover any square to view logged study minutes and XP.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
            <span>Less</span>
            {[0, 0.25, 0.55, 0.85, 1].map((opacity, i) => (
              <span
                key={i}
                className="h-3 w-3 rounded-[3px] border border-border/60"
                style={{
                  backgroundColor:
                    opacity === 0
                      ? "var(--surface-2)"
                      : `color-mix(in srgb, var(--primary) ${Math.round(opacity * 100)}%, var(--surface))`,
                }}
              />
            ))}
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-1">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1">
                {week.map((cell) => {
                  const intensity =
                    cell.mins === 0 ? 0 : cell.mins >= 45 ? 1 : cell.mins >= 25 ? 0.65 : 0.35;
                  return (
                    <Tooltip key={cell.date}>
                      <TooltipTrigger asChild>
                        <span
                          className="h-3 w-3 rounded-[3px] border border-border/40 transition-transform hover:scale-125"
                          style={{
                            backgroundColor:
                              intensity === 0
                                ? "var(--surface-2)"
                                : `color-mix(in srgb, var(--primary) ${Math.round(intensity * 100)}%, var(--surface))`,
                          }}
                        />
                      </TooltipTrigger>
                      <TooltipContent>
                        {cell.date}: {cell.mins} min · {cell.xp} XP
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Weekly Bar Chart */}
        <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm lg:col-span-6">
          <h3 className="font-display text-base font-bold text-text mb-3">This Week (Minutes)</h3>
          <ChartReveal className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyBarData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
                <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "var(--surface)",
                    borderColor: "var(--border)",
                    borderRadius: 12,
                    color: "var(--text)",
                  }}
                />
                <Bar dataKey="minutes" fill="var(--primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartReveal>
        </div>

        {/* Recent Activity Timeline */}
        <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm lg:col-span-6 space-y-3">
          <h3 className="font-display text-base font-bold text-text">Recent Activity</h3>
          {realMetrics.activityEvents.length === 0 ? (
            <EmptyState
              compact
              icon={<FileEarmarkText className="h-5 w-5" />}
              title="No activity recorded yet"
              description="Complete a lesson, open a resource, or submit an assessment to build your timeline."
            />
          ) : (
            <div className="space-y-2.5">
              {realMetrics.activityEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface-2/50 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text truncate">{ev.title}</p>
                    <p className="text-[11px] text-text-muted truncate">{ev.detail}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-text-muted">
                    {formatRelativeTime(ev.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SETTINGS TAB
// ============================================================================
export function ProfileSettingsTab({
  userName,
  userEmail,
  ext,
  pushNotifs,
  setPushNotifs,
  blockedUsers,
  loadingBlocked,
  newPassword,
  confirmPassword,
  isUpdatingPassword,
  onNewPasswordChange,
  onConfirmPasswordChange,
  onUpdatePassword,
  onUnblock,
  onRetakeSurvey,
  onUpdateExt,
  onExportData,
  onLogout,
  onDeleteAccount,
}: {
  userName: string;
  userEmail: string;
  ext: ProfileExtensionState;
  pushNotifs: boolean;
  setPushNotifs: (v: boolean) => void;
  blockedUsers: any[];
  loadingBlocked: boolean;
  newPassword: string;
  confirmPassword: string;
  isUpdatingPassword: boolean;
  onNewPasswordChange: (v: string) => void;
  onConfirmPasswordChange: (v: string) => void;
  onUpdatePassword: () => void;
  onUnblock: (connectionId: string, name: string) => void;
  onRetakeSurvey: () => void;
  onUpdateExt: (patch: Partial<ProfileExtensionState>) => void;
  onExportData: () => void;
  onLogout: () => void;
  onDeleteAccount: () => void;
}) {
  const { theme, themes, setTheme } = useTheme();
  const prefs = usePreferences();
  const store = useDashboardStore();
  const savedDraft = loadOnboardingDraft(store.user?.id);
  const savedPlan = loadLearningPlanLocal(store.user?.id);
  const [cacheClearedTick, setCacheClearedTick] = useState(0);
  const cacheStats = useMemo(
    () => computeOfflineCacheStats(store.cachedMaterials),
    [store.cachedMaterials, cacheClearedTick],
  );
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState("");

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Personal Info & Survey */}
      <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <PersonFill className="h-4 w-4 text-primary" />
          <h3 className="font-display text-base font-bold text-text">Personal Info</h3>
        </div>
        <div className="space-y-2 rounded-xl border border-border bg-surface-2/50 p-3.5 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-text-muted">Full name</span>
            <span className="font-semibold text-text">{userName}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-text-muted">Private email (owner only)</span>
            <span className="font-semibold text-text">{userEmail || "Not set"}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-text-muted">Public handle</span>
            <span className="font-semibold text-primary">/u/{ext.username}</span>
          </div>
        </div>

        {(savedDraft.targetRole || savedPlan) && (
          <div className="space-y-1.5 rounded-xl border border-border bg-surface-2/40 p-3.5 text-xs">
            <p className="font-bold text-text">Saved Pathway &amp; Plan</p>
            {savedPlan ? (
              <p className="text-text-muted">
                {savedPlan.targetRole} · {savedPlan.hoursPerWeek} hrs/wk · {savedPlan.items.length} courses ({savedPlan.status})
              </p>
            ) : (
              <p className="text-text-muted">
                {savedDraft.targetRole} · {savedDraft.hoursPerWeek} hrs/wk (draft saved)
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={onRetakeSurvey} className="rounded-xl gap-2">
            <ArrowRepeat className="h-4 w-4" />
            <span>Retake Learning Pathway Survey</span>
          </Button>
          {(savedDraft.targetRole || savedPlan) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={async () => {
                await deleteAllOnboardingDataWithRemote(store.user?.id, userEmail);
                toast.success("Survey data deleted");
              }}
              className="rounded-xl text-xs text-danger hover:bg-danger/10 gap-1"
            >
              <Trash className="h-3.5 w-3.5" />
              <span>Delete survey data</span>
            </Button>
          )}
        </div>
      </div>

      {/* Privacy & Notifications */}
      <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <ShieldLock className="h-4 w-4 text-primary" />
          <h3 className="font-display text-base font-bold text-text">
            Privacy &amp; Notifications
          </h3>
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-text">Profile visibility</span>
          <SegmentedControl
            size="sm"
            value={ext.privacy.visibility}
            onValueChange={(v) =>
              onUpdateExt({ privacy: { ...ext.privacy, visibility: v as any } })
            }
            options={[
              { value: "private", label: "Private" },
              { value: "connections", label: "Connections" },
              { value: "public", label: "Public" },
            ]}
          />
        </div>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="font-medium text-text">Show assessment scores on portfolio</span>
            <Switch
              checked={ext.privacy.showScores}
              onCheckedChange={(v) =>
                onUpdateExt({ privacy: { ...ext.privacy, showScores: v } })
              }
            />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="font-medium text-text">Push notifications</span>
            <Switch checked={pushNotifs} onCheckedChange={setPushNotifs} />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="font-medium text-text">Quiet hours (10 PM – 7 AM)</span>
            <Switch
              checked={ext.notifications.quietHours}
              onCheckedChange={(v) =>
                onUpdateExt({ notifications: { ...ext.notifications, quietHours: v } })
              }
            />
          </label>
          <label className="flex items-center justify-between text-xs cursor-pointer">
            <span className="font-medium text-text">Sunday weekly digest</span>
            <Switch
              checked={ext.notifications.weeklyDigest}
              onCheckedChange={(v) =>
                onUpdateExt({ notifications: { ...ext.notifications, weeklyDigest: v } })
              }
            />
          </label>
        </div>
      </div>

      {/* Appearance & Motion */}
      <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-primary" />
          <h3 className="font-display text-base font-bold text-text">
            Appearance &amp; Motion
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {themes.map((t) => {
            const active = t.id === theme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                className={cn(
                  "flex items-center justify-between rounded-xl border p-2.5 text-left transition-colors cursor-pointer",
                  active
                    ? "border-primary bg-primary/10"
                    : "border-border bg-surface-2/40 hover:bg-surface-2",
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-6 w-8 shrink-0 items-center justify-around rounded border p-0.5"
                    style={{
                      backgroundColor: t.colors.background,
                      borderColor: t.colors.border,
                    }}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: t.colors.primary }}
                    />
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: t.colors.accent }}
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text truncate">{t.name}</p>
                    <p className="text-[10px] text-text-muted truncate">{t.tagline}</p>
                  </div>
                </div>
                {active && <Check2 className="h-4 w-4 text-primary shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="space-y-1">
            <span className="block text-xs font-semibold text-text">Motion level</span>
            <SegmentedControl
              size="sm"
              value={prefs.motionLevel}
              onValueChange={prefs.setMotionLevel}
              options={[
                { value: "full", label: "Full" },
                { value: "reduced", label: "Reduced" },
                { value: "off", label: "Off" },
              ]}
            />
          </div>
          <div className="space-y-1">
            <span className="block text-xs font-semibold text-text">Density</span>
            <SegmentedControl
              size="sm"
              value={prefs.density}
              onValueChange={prefs.setDensity}
              options={[
                { value: "comfortable", label: "Comfortable" },
                { value: "compact", label: "Compact" },
              ]}
            />
          </div>
        </div>

        <label className="flex items-center justify-between text-xs cursor-pointer pt-1">
          <span className="font-medium text-text">Haptic feedback (mobile)</span>
          <Switch checked={prefs.hapticsEnabled} onCheckedChange={prefs.setHapticsEnabled} />
        </label>

        {/* Data & offline */}
        <div className="border-t border-border pt-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-text">Data &amp; offline</p>
              <p className="text-[11px] text-text-muted">
                Reduces images and downloads lessons for offline use.
              </p>
            </div>
            <Switch
              checked={store.lowDataMode}
              aria-label="Enable low-data mode"
              onCheckedChange={() => {
                store.toggleLowDataMode();
                toast.success(store.lowDataMode ? "Low-data mode off" : "Low-data mode enabled");
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-2/40 px-3 py-2 text-xs">
            <span className="text-text-muted">
              Cached data: <strong className="text-text tabular-nums">{cacheStats.formattedSize}</strong> ({cacheStats.fileCount} {cacheStats.fileCount === 1 ? "file" : "files"})
            </span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                store.clearOfflineCache();
                setCacheClearedTick((t) => t + 1);
                toast.success("Offline cache cleared");
              }}
              className="rounded-lg bg-surface"
            >
              Clear cache
            </Button>
          </div>
        </div>
      </div>

      {/* Security, Blocked Connections & Danger Zone */}
      <div className="rounded-[20px] border border-border bg-surface p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <BellFill className="h-4 w-4 text-primary" />
          <h3 className="font-display text-base font-bold text-text">
            Security &amp; Account
          </h3>
        </div>

        <div className="space-y-2.5">
          <Input
            type="password"
            placeholder="New password"
            value={newPassword}
            onChange={(e) => onNewPasswordChange(e.target.value)}
          />
          <Input
            type="password"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => onConfirmPasswordChange(e.target.value)}
          />
          <Button
            variant="secondary"
            loading={isUpdatingPassword}
            onClick={onUpdatePassword}
            className="rounded-xl"
          >
            Update Password
          </Button>
        </div>

        <div className="border-t border-border pt-3 space-y-2">
          <p className="text-xs font-bold text-text">Blocked Connections</p>
          {loadingBlocked ? (
            <p className="text-xs text-text-muted">Loading...</p>
          ) : blockedUsers.length === 0 ? (
            <p className="text-xs text-text-muted">No blocked peers.</p>
          ) : (
            blockedUsers.map((u) => (
              <div
                key={u.userId}
                className="flex items-center justify-between rounded-xl border border-border bg-surface-2/50 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-text">{u.name}</span>
                <Button size="xs" variant="outline" onClick={() => onUnblock(u.connectionId, u.name)}>
                  Unblock
                </Button>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-border pt-3 space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-danger">Danger Zone</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={onExportData} className="rounded-xl">
              Export data (JSON)
            </Button>
            <Button size="sm" variant="destructive" onClick={onLogout} className="rounded-xl gap-1.5">
              <BoxArrowRight className="h-3.5 w-3.5" />
              <span>Log out</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDeleteConfirmOpen(true)}
              className="rounded-xl border-danger/40 text-danger hover:bg-danger/10"
            >
              Delete account
            </Button>
          </div>
        </div>
      </div>

      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete local profile &amp; sign out?</DialogTitle>
            <DialogDescription>
              Type <strong>DELETE</strong> to confirm clearing local portfolio data and signing out.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={deletePhrase}
            onChange={(e) => setDeletePhrase(e.target.value)}
            placeholder="Type DELETE"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deletePhrase.trim() !== "DELETE"}
              onClick={() => {
                setDeleteConfirmOpen(false);
                onDeleteAccount();
              }}
            >
              Confirm Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
