import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useDrag } from "@use-gesture/react";
import { ChevronRight, Eye, HouseDoor } from "react-bootstrap-icons";
import { useDashboardStore } from "@/lib/store";
import { useProgress } from "@/lib/useProgress";
import { upsertPublicPortfolio } from "@/lib/supabase-db";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { ProfileHero } from "./ProfileHero";
import {
  AddProjectModal,
  AvatarCropModal,
  BadgeDetailModal,
  EditProfileDrawer,
  ShareProfileModal,
} from "./ProfileModals";
import { ProfileStatsStrip, ProfileStrengthCard } from "./ProfileStatsAndStrength";
import {
  ProfileAchievementsTab,
  ProfileActivityTab,
  ProfileOverviewTab,
  ProfileProjectsTab,
  ProfileSettingsTab,
  ProfileSkillsTab,
} from "./ProfileTabsContent";
import {
  EnrichedAchievement,
  ProfileExtensionState,
  getBadgeRarity,
  loadProfileExtension,
  readRealActivityMetrics,
  saveProfileExtension,
} from "./ProfileTypes";

const PROFILE_TABS = [
  { id: "overview", label: "Overview" },
  { id: "skills", label: "Skills" },
  { id: "projects", label: "Projects" },
  { id: "achievements", label: "Achievements" },
  { id: "activity", label: "Activity" },
  { id: "settings", label: "Settings" },
] as const;

type ProfileTabId = (typeof PROFILE_TABS)[number]["id"];

export interface ProfileWebProps {
  achievementsRaw: any[];
  blockedUsers: any[];
  loadingBlocked: boolean;
  pushNotifs: boolean;
  setPushNotifs: (v: boolean) => void;
  newPassword: string;
  confirmPassword: string;
  isUpdatingPassword: boolean;
  setNewPassword: (v: string) => void;
  setConfirmPassword: (v: string) => void;
  handleUpdatePassword: () => void;
  handleUnblock: (connectionId: string, name: string) => void;
  handleLogout: () => void;
}

export function ProfileSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 md:px-6">
      <div className="overflow-hidden rounded-[24px] border border-border bg-surface">
        <Skeleton className="h-40 w-full rounded-none" />
        <div className="p-6 space-y-4">
          <div className="flex items-end gap-4 -mt-16">
            <Skeleton className="h-28 w-28 rounded-full border-4 border-surface" />
            <div className="space-y-2 pb-2">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
          <Skeleton className="h-10 w-full max-w-md" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-28 rounded-[20px]" />
    </div>
  );
}

export function ProfileWeb({
  achievementsRaw,
  blockedUsers,
  loadingBlocked,
  pushNotifs,
  setPushNotifs,
  newPassword,
  confirmPassword,
  isUpdatingPassword,
  setNewPassword,
  setConfirmPassword,
  handleUpdatePassword,
  handleUnblock,
  handleLogout,
}: ProfileWebProps) {
  const store = useDashboardStore();
  const progress = useProgress();
  const navigate = useNavigate();

  const userId = progress.userId || undefined;
  const userName = progress.userName;
  const userEmail = store.user?.email || "";
  const focusDomain = store.surveyAnswers?.focusDomain || "Frontend";
  const proficiency = store.surveyAnswers?.proficiency || "Beginner";
  const streak = progress.streak;
  const xp = progress.xp;
  const level = progress.level;
  const enrolledCourses = store.enrolledCourses || [];
  const completedCourses = enrolledCourses.filter((c) => c.progress === 100);
  const recommendedCourses = store.recommendations?.courses || [];

  const [ext, setExt] = useState<ProfileExtensionState>(() =>
    loadProfileExtension(userId, userName, userEmail, focusDomain),
  );

  useEffect(() => {
    setExt(loadProfileExtension(userId, userName, userEmail, focusDomain));
  }, [userId, userName, userEmail, focusDomain]);

  const updateExt = (patch: Partial<ProfileExtensionState>) => {
    setExt((prev) => {
      const next = { ...prev, ...patch };
      saveProfileExtension(userId, next);
      return next;
    });
  };

  const [activeTab, setActiveTab] = useState<ProfileTabId>("overview");
  const [recruiterPreview, setRecruiterPreview] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editFocus, setEditFocus] = useState<"basics" | "links">("basics");
  const [avatarCropOpen, setAvatarCropOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [addProjectOpen, setAddProjectOpen] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState<EnrichedAchievement | null>(null);

  const realMetrics = useMemo(
    () => readRealActivityMetrics(userId, focusDomain, enrolledCourses, streak, xp),
    [userId, focusDomain, enrolledCourses, streak, xp],
  );

  const enrichedAchievements = useMemo<EnrichedAchievement[]>(() => {
    return achievementsRaw.map((a) => {
      const metric = a.metric || "courses_completed";
      const threshold = Number(a.threshold) || 1;
      const currentValue =
        metric === "streak"
          ? streak
          : metric === "xp"
            ? xp
            : completedCourses.length;
      const unlocked = currentValue >= threshold;
      const iconKey =
        metric === "streak"
          ? "fire"
          : metric === "xp"
            ? "bolt"
            : threshold >= 3
              ? "mortarboard"
              : "trophy";
      return {
        id: String(a.id),
        title: a.title,
        requirement: a.requirement,
        metric,
        threshold,
        currentValue,
        unlocked,
        earnedDate: unlocked ? "Unlocked" : undefined,
        rarity: getBadgeRarity(threshold, metric),
        iconKey,
      };
    });
  }, [achievementsRaw, streak, xp, completedCourses.length]);

  // Keep /u/:username public portfolio mirror synced with privacy & stats (never stores email)
  useEffect(() => {
    if (!userId || !ext.username) return;
    void upsertPublicPortfolio(userId, {
      username: ext.username,
      user_id: userId,
      visibility: ext.privacy.visibility,
      name: userName,
      headline: ext.headline,
      location: ext.location,
      target_role: ext.targetRole,
      focus_domain: focusDomain,
      proficiency,
      bio: ext.bio,
      open_to_opportunities: ext.openToOpportunities,
      github_url: ext.links.github,
      linkedin_url: ext.links.linkedin,
      website_url: ext.links.website,
      skills: ext.skills.map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        proficiency: s.proficiency,
      })),
      projects: ext.projects.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        tech: p.tech,
        githubUrl: p.githubUrl,
        liveUrl: p.liveUrl,
        status: p.status,
      })),
      badges: enrichedAchievements
        .filter((a) => a.unlocked)
        .map((a) => ({
          title: a.title,
          requirement: a.requirement,
          rarity: a.rarity,
        })),
      show_scores: ext.privacy.showScores,
      xp,
      streak,
      courses_completed: completedCourses.length,
      assessments_passed: ext.privacy.showScores ? realMetrics.assessmentsPassed : null,
      career_fit_score:
        ext.privacy.showScores &&
        typeof progress.careerFitScore === "number" &&
        progress.careerFitScore > 0
          ? progress.careerFitScore
          : null,
    });
  }, [
    userId,
    userName,
    focusDomain,
    proficiency,
    ext,
    xp,
    streak,
    completedCourses.length,
    realMetrics.assessmentsPassed,
    enrichedAchievements,
    progress.careerFitScore,
  ]);

  const handleDownloadResume = () => {
    const win = window.open("", "_blank");
    if (!win) {
      toast.info("Allow popups to export your printable resume PDF");
      return;
    }
    const skillsHtml = ext.skills.map((s) => `<li>${s.name} (${s.category})</li>`).join("");
    const projectsHtml = ext.projects
      .map(
        (p) =>
          `<div style="margin-bottom:10px"><strong>${p.title}</strong> — ${p.description}<br/><small>${p.tech.join(" · ")}</small></div>`,
      )
      .join("");
    win.document.write(`
      <html><head><title>${userName} - Resume</title>
      <style>body{font-family:Inter,system-ui,sans-serif;max-width:780px;margin:40px auto;padding:0 24px;color:#0f172a;line-height:1.5}
      h1{margin:0;font-size:26px}h2{font-size:14px;text-transform:uppercase;letter-spacing:0.06em;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin-top:22px}
      .meta{color:#475569;font-size:13px;margin-top:4px}</style></head>
      <body>
        <h1>${userName}</h1>
        <div class="meta">${ext.headline} · ${ext.location || focusDomain} · ${ext.targetRole}</div>
        <div class="meta">${[ext.links.github, ext.links.linkedin, ext.links.website].filter(Boolean).join(" | ")}</div>
        ${ext.bio ? `<h2>Summary</h2><p>${ext.bio}</p>` : ""}
        <h2>Skills</h2><ul>${skillsHtml || "<li>In progress via EduSync pathway</li>"}</ul>
        <h2>Projects</h2>${projectsHtml || "<p>Building portfolio projects on EduSync.</p>"}
        <h2>Learning Credentials</h2>
        <p>${completedCourses.length} courses completed · ${realMetrics.assessmentsPassed} assessments passed · ${xp.toLocaleString()} XP</p>
      </body></html>
    `);
    win.document.close();
    win.print();
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: { name: userName, email: userEmail, focusDomain, proficiency, xp, streak },
      portfolio: ext,
      enrolledCourses,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `edusync-profile-${ext.username}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Profile data exported");
  };

  const visibleTabs = recruiterPreview
    ? PROFILE_TABS.filter((t) => t.id !== "settings" && t.id !== "activity")
    : PROFILE_TABS;

  useEffect(() => {
    if (recruiterPreview && (activeTab === "settings" || activeTab === "activity")) {
      setActiveTab("overview");
    }
  }, [recruiterPreview, activeTab]);

  // Mobile horizontal swipe between profile tabs
  const bindTabSwipe = useDrag(
    ({ active, movement: [mx], velocity: [vx], direction: [dx], event }) => {
      const pointerType = (event as PointerEvent | undefined)?.pointerType;
      if (pointerType && pointerType === "mouse") return;
      if (active) return;
      const idx = visibleTabs.findIndex((t) => t.id === activeTab);
      if (mx < -64 || (vx > 0.5 && dx < 0 && mx < -24)) {
        if (idx < visibleTabs.length - 1) setActiveTab(visibleTabs[idx + 1].id);
      } else if (mx > 64 || (vx > 0.5 && dx > 0 && mx > 24)) {
        if (idx > 0) setActiveTab(visibleTabs[idx - 1].id);
      }
    },
    { axis: "x", filterTaps: true, pointer: { touch: true } },
  );

  if (store.isLoadingProfile) {
    return <ProfileSkeleton />;
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-5 md:px-6 md:py-6">
      {/* Page Breadcrumb & Recruiter Mode Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-text-muted">
          <HouseDoor className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Home</span>
          <ChevronRight className="h-3 w-3 opacity-60" aria-hidden="true" />
          <span className="font-semibold text-text">Profile</span>
        </nav>

        {recruiterPreview && (
          <div className="flex items-center gap-2 rounded-full border border-primary/35 bg-primary/12 px-3 py-1 text-xs font-semibold text-primary">
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Recruiter View · Read-only portfolio</span>
            <button
              type="button"
              onClick={() => setRecruiterPreview(false)}
              className="ml-1 underline cursor-pointer"
            >
              Exit
            </button>
          </div>
        )}
      </div>

      {/* STEP 1: PROFILE HERO */}
      <ProfileHero
        name={userName}
        level={level}
        focusDomain={focusDomain}
        proficiency={proficiency}
        ext={ext}
        recruiterPreview={recruiterPreview}
        onToggleRecruiterPreview={() => setRecruiterPreview((v) => !v)}
        onChangeCover={(preset) => updateExt({ coverPreset: preset })}
        onOpenAvatarCrop={() => setAvatarCropOpen(true)}
        onOpenEdit={(focus) => {
          setEditFocus(focus || "basics");
          setEditOpen(true);
        }}
        onOpenShare={() => setShareOpen(true)}
        onDownloadResume={handleDownloadResume}
        onToggleOpenToWork={(next) => updateExt({ openToOpportunities: next })}
        onContactClick={() => setShareOpen(true)}
      />

      {/* STEP 2: STATS STRIP + PROFILE STRENGTH */}
      <ProfileStatsStrip
        xp={xp}
        streak={streak}
        assessmentsPassed={realMetrics.assessmentsPassed}
        resourcesCompleted={realMetrics.resourcesCompleted}
      />

      {!recruiterPreview && (
        <ProfileStrengthCard
          ext={ext}
          assessmentsPassed={realMetrics.assessmentsPassed}
          onMarkCelebrated={() => updateExt({ strengthCelebrated: true })}
          onActionAddPhoto={() => setAvatarCropOpen(true)}
          onActionBio={() => {
            setEditFocus("basics");
            setEditOpen(true);
          }}
          onActionGithub={() => {
            setEditFocus("links");
            setEditOpen(true);
          }}
          onActionSkills={() => setActiveTab("skills")}
          onActionProject={() => {
            setActiveTab("projects");
            setAddProjectOpen(true);
          }}
          onActionAssessment={() => navigate({ to: "/assessments" })}
        />
      )}

      {/* STEP 3: TABBED CONTENT */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ProfileTabId)}>
        <div className="overflow-x-auto no-scrollbar">
          <TabsList className="w-max min-w-full sm:min-w-0">
            {visibleTabs.map((tab) => (
              <TabsTrigger key={tab.id} value={tab.id}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <div {...(bindTabSwipe() as any)} className="touch-pan-y">
          <TabsContent value="overview">
            <ProfileOverviewTab
              ext={ext}
              focusDomain={focusDomain}
              proficiency={proficiency}
              streak={streak}
              xp={xp}
              enrolledCourses={enrolledCourses}
              recommendedCourses={recommendedCourses}
              achievements={enrichedAchievements}
              recruiterPreview={recruiterPreview}
              onToggleRecruiterPreview={() => setRecruiterPreview((v) => !v)}
              onUpdateExt={updateExt}
              onInspectBadge={setSelectedBadge}
            />
          </TabsContent>

          <TabsContent value="skills">
            <ProfileSkillsTab
              ext={ext}
              passedAssessments={realMetrics.passedAssessmentsList}
              readOnly={recruiterPreview}
              onAddSkill={(sk) =>
                updateExt({
                  skills: [...ext.skills, { ...sk, id: `sk_${Date.now()}` }],
                })
              }
              onRemoveSkill={(id) =>
                updateExt({ skills: ext.skills.filter((s) => s.id !== id) })
              }
            />
          </TabsContent>

          <TabsContent value="projects">
            <ProfileProjectsTab
              projects={ext.projects}
              readOnly={recruiterPreview}
              onOpenAddProject={() => setAddProjectOpen(true)}
              onDeleteProject={(id) =>
                updateExt({ projects: ext.projects.filter((p) => p.id !== id) })
              }
            />
          </TabsContent>

          <TabsContent value="achievements">
            <ProfileAchievementsTab
              achievements={enrichedAchievements}
              completedCourses={completedCourses}
              userName={userName}
              onInspectBadge={setSelectedBadge}
            />
          </TabsContent>

          {!recruiterPreview && (
            <>
              <TabsContent value="activity">
                <ProfileActivityTab
                  realMetrics={realMetrics}
                  streak={streak}
                  xp={xp}
                />
              </TabsContent>

              <TabsContent value="settings">
                <ProfileSettingsTab
                  userName={userName}
                  userEmail={userEmail}
                  ext={ext}
                  pushNotifs={pushNotifs}
                  setPushNotifs={setPushNotifs}
                  blockedUsers={blockedUsers}
                  loadingBlocked={loadingBlocked}
                  newPassword={newPassword}
                  confirmPassword={confirmPassword}
                  isUpdatingPassword={isUpdatingPassword}
                  onNewPasswordChange={setNewPassword}
                  onConfirmPasswordChange={setConfirmPassword}
                  onUpdatePassword={handleUpdatePassword}
                  onUnblock={handleUnblock}
                  onRetakeSurvey={() => {
                    navigate({ to: "/onboarding", search: { retake: "1" } });
                  }}
                  onUpdateExt={updateExt}
                  onExportData={handleExportData}
                  onLogout={handleLogout}
                  onDeleteAccount={() => {
                    if (typeof window !== "undefined" && window.localStorage) {
                      window.localStorage.removeItem(
                        `edusync_profile_ext_${userId || "guest"}`,
                      );
                    }
                    handleLogout();
                  }}
                />
              </TabsContent>
            </>
          )}
        </div>
      </Tabs>

      {/* MODALS & DRAWERS */}
      <EditProfileDrawer
        open={editOpen}
        onOpenChange={setEditOpen}
        initialFocus={editFocus}
        ext={ext}
        onSave={updateExt}
      />

      <AvatarCropModal
        open={avatarCropOpen}
        onOpenChange={setAvatarCropOpen}
        currentAvatar={ext.avatarDataUrl}
        onSave={(dataUrl) => {
          updateExt({ avatarDataUrl: dataUrl });
          toast.success("Profile photo updated");
        }}
      />

      <ShareProfileModal
        open={shareOpen}
        onOpenChange={setShareOpen}
        username={ext.username}
        name={userName}
      />

      <AddProjectModal
        open={addProjectOpen}
        onOpenChange={setAddProjectOpen}
        onAdd={(proj) =>
          updateExt({
            projects: [
              { ...proj, id: `proj_${Date.now()}`, createdAt: Date.now() },
              ...ext.projects,
            ],
          })
        }
      />

      <BadgeDetailModal
        badge={selectedBadge}
        open={Boolean(selectedBadge)}
        onOpenChange={(o) => !o && setSelectedBadge(null)}
      />
    </div>
  );
}
