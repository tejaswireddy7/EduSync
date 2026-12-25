import React, { useState, useEffect } from "react";
import { createRootRoute, Outlet, Link, useLocation } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Sparkles, Zap } from "lucide-react";
import {
  BarChart,
  BarChartFill,
  ChatDots,
  ChatDotsFill,
  ClipboardCheck,
  ClipboardCheckFill,
  Collection,
  CollectionFill,
  HouseDoor,
  HouseDoorFill,
  Person,
  PersonFill,
} from "react-bootstrap-icons";
import AuthScreen from "../screens/AuthScreen";
import { useDashboardStore } from "../lib/store";
import { supabase } from "../lib/supabase";
import { fetchDBAllIncomingUnreadCount, fetchDBResources } from "../lib/supabase-db";
import { ThemeProvider } from "../lib/theme";
import { PreferencesProvider, usePreferences } from "../lib/preferences";
import { SPRING_TOKENS } from "../lib/motion";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { CommandPalette, CommandPaletteTrigger } from "../components/CommandPalette";
import { TooltipProvider } from "../components/ui/tooltip";
import { Toaster } from "../components/ui/toast";
import { Button } from "../components/ui/button";
import { AnimatedNumber, PageTransition, StreakFlame } from "../components/motion";
import { MotionShowcaseModal } from "../components/motion/MotionShowcaseModal";

export const Route = createRootRoute({
  component: RootLayout,
});

function RootLayout() {
  return (
    <PreferencesProvider>
      <ThemeProvider>
        <TooltipProvider delayDuration={200}>
          <RootShell />
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </ThemeProvider>
    </PreferencesProvider>
  );
}

function RootShell() {
  const store = useDashboardStore();
  const { prefersReducedMotion, haptic } = usePreferences();
  const isAuthenticated = store.user !== null;
  const [openAssessmentsCount, setOpenAssessmentsCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [newResourcesCount, setNewResourcesCount] = useState(0);
  const [commandOpen, setCommandOpen] = useState(false);
  const [motionDemoOpen, setMotionDemoOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    if (!store.user) return;
    async function loadCounts() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const focusDomain = store.surveyAnswers?.focusDomain || "Mobile";
          const key = `assessments_${user.id}_${focusDomain}`;
          const cached = localStorage.getItem(key);
          if (cached) {
            const items = JSON.parse(cached);
            const count = items.filter((a: any) => a.status !== "submitted").length;
            setOpenAssessmentsCount(count);
          } else {
            setOpenAssessmentsCount(0);
          }
        }
      } catch (e) {
        console.warn(e);
      }
    }
    loadCounts();
    const interval = setInterval(loadCounts, 3000);
    return () => clearInterval(interval);
  }, [
    store.user,
    store.submittedAssessmentId,
    store.surveyAnswers?.focusDomain,
    store.enrolledCourses,
    store.isLoadingRecommendations,
  ]);

  useEffect(() => {
    if (!store.user) return;

    let active = true;
    async function pollUnreadMessages() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const count = await fetchDBAllIncomingUnreadCount(user.id);
        if (!active) return;

        setUnreadMessagesCount(count);
      } catch {
        // Safe catch
      }
    }

    pollUnreadMessages();
    const interval = setInterval(pollUnreadMessages, 1000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [store.user]);

  useEffect(() => {
    if (!store.user) return;

    let active = true;
    async function updateNewResourcesBadge() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const dbRes = await fetchDBResources();
        if (!active) return;

        const seenKey = `seen_resources_${user.id}`;
        const seenStr = localStorage.getItem(seenKey);
        const seenIds = seenStr ? JSON.parse(seenStr) : [];
        const seenSet = new Set(seenIds);

        const newResources = dbRes.filter((r: any) => r.id && !seenSet.has(r.id));

        if (location.pathname === "/resources") {
          const allIds = dbRes.map((r: any) => r.id).filter(Boolean);
          localStorage.setItem(seenKey, JSON.stringify(allIds));
          setNewResourcesCount(0);
        } else {
          setNewResourcesCount(newResources.length);
        }
      } catch (err) {
        console.warn("Failed to check new resources:", err);
      }
    }

    updateNewResourcesBadge();
    const interval = setInterval(updateNewResourcesBadge, 5000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [store.user, location.pathname]);

  const navItems = [
    {
      to: "/",
      label: "Dashboard",
      Icon: HouseDoor,
      ActiveIcon: HouseDoorFill,
    },
    {
      to: "/assessments",
      label: "Assessments",
      Icon: ClipboardCheck,
      ActiveIcon: ClipboardCheckFill,
      badge: openAssessmentsCount > 0 ? String(openAssessmentsCount) : undefined,
    },
    {
      to: "/chat",
      label: "Messenger",
      Icon: ChatDots,
      ActiveIcon: ChatDotsFill,
      badge: unreadMessagesCount > 0 ? String(unreadMessagesCount) : undefined,
    },
    {
      to: "/evaluation",
      label: "Analytics",
      Icon: BarChart,
      ActiveIcon: BarChartFill,
    },
    {
      to: "/resources",
      label: "Resource Hub",
      Icon: Collection,
      ActiveIcon: CollectionFill,
      badge: newResourcesCount > 0 ? String(newResourcesCount) : undefined,
    },
    {
      to: "/profile",
      label: "Profile",
      Icon: Person,
      ActiveIcon: PersonFill,
    },
  ];

  if (!isAuthenticated) {
    return (
      <div className="relative min-h-screen w-screen bg-background text-text">
        <div className="fixed right-4 top-4 z-50 flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMotionDemoOpen(true)}
            className="rounded-xl gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <span className="hidden sm:inline text-xs font-semibold">Motion Lab</span>
          </Button>
          <ThemeSwitcher />
        </div>
        <AuthScreen onSuccess={() => {}} />
        <MotionShowcaseModal open={motionDemoOpen} onOpenChange={setMotionDemoOpen} />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background font-sans text-text antialiased">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col border-r border-border bg-surface shadow-xs shrink-0">
        <div className="flex h-16 items-center px-6 border-b border-border">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.png"
              className="h-9 w-9 rounded-xl object-contain shadow-xs bg-primary/10"
              alt="EduSync Logo"
            />
            <div>
              <h1 className="font-display text-base font-bold tracking-tight text-text">
                EduSync
              </h1>
              <p className="text-[10px] font-semibold tracking-wider text-text-muted uppercase">
                Student Pathway
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5 overflow-y-auto" aria-label="Primary">
          {navItems.map((item) => {
            const isActive =
              item.to === "/"
                ? location.pathname === "/"
                : location.pathname.startsWith(item.to);
            const NavIcon = isActive ? item.ActiveIcon : item.Icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                onClick={() => haptic("tap")}
                className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${
                  isActive
                    ? "text-primary font-semibold"
                    : "text-text-muted hover:bg-surface-2/70 hover:text-text"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    transition={prefersReducedMotion ? { duration: 0.12 } : SPRING_TOKENS.snappy}
                    className="absolute inset-0 rounded-xl bg-primary/12"
                  />
                )}
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-bar"
                    transition={prefersReducedMotion ? { duration: 0.12 } : SPRING_TOKENS.snappy}
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-primary"
                  />
                )}
                <NavIcon className="relative z-10 h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span className="relative z-10 flex-1 truncate">{item.label}</span>
                {item.badge && (
                  <span className="relative z-10 bg-primary/15 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border bg-surface-2/40">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-full bg-primary/15 flex items-center justify-center text-sm font-semibold text-primary uppercase shrink-0">
              {(store.user?.name || "Student")
                .split(" ")
                .map((n: string) => n[0])
                .join("")
                .substring(0, 2) || "S"}
            </div>
            <div className="truncate">
              <p className="text-xs font-semibold truncate text-text">
                {store.user?.name || "Student"}
              </p>
              <p className="text-[11px] text-text-muted truncate">
                {store.user?.email || "student@edusync.ai"}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex flex-1 flex-col overflow-hidden relative">
        {/* Top Utility Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface/90 px-4 md:px-6 backdrop-blur-md z-30">
          <div className="flex items-center gap-2.5 md:hidden">
            <img
              src="/logo.png"
              className="h-8 w-8 rounded-lg object-contain bg-primary/10"
              alt="EduSync"
            />
            <span className="font-display text-sm font-bold text-text">EduSync</span>
          </div>

          <div className="hidden md:flex items-center gap-2">
            <CommandPaletteTrigger onClick={() => setCommandOpen(true)} />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <div className="md:hidden">
              <CommandPaletteTrigger onClick={() => setCommandOpen(true)} />
            </div>

            <div className="hidden lg:flex items-center gap-1.5 rounded-full border border-border bg-surface-2/70 px-3 py-1 text-xs font-semibold text-text">
              <Zap className="h-3.5 w-3.5 text-primary" />
              <AnimatedNumber value={store.user?.xp ?? 0} suffix=" XP" />
            </div>

            <StreakFlame streak={store.user?.streak ?? 0} compact />

            <Button
              variant="outline"
              size="sm"
              onClick={() => setMotionDemoOpen(true)}
              className="rounded-xl gap-1.5 h-9"
              title="Open Phase A Motion Preview"
            >
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline text-xs font-semibold">Motion Lab</span>
            </Button>

            <ThemeSwitcher />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden pb-20 md:pb-0">
          {store.profileSyncError && (
            <div
              role="status"
              className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-xs text-text md:mx-6"
            >
              <span className="font-medium">{store.profileSyncError}</span>
              <Button
                variant="outline"
                size="xs"
                onClick={() => void store.retrySyncProfile()}
                className="h-7 rounded-lg border-warning/40 bg-surface text-text hover:bg-surface-2"
              >
                Retry sync
              </Button>
            </div>
          )}
          <PageTransition routeKey={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 h-16 border-t border-border bg-surface/95 text-text flex items-center justify-around px-2 z-40 shadow-lg backdrop-blur-md"
        >
          {navItems.map((item) => {
            const isActive =
              item.to === "/"
                ? location.pathname === "/"
                : location.pathname.startsWith(item.to);
            const NavIcon = isActive ? item.ActiveIcon : item.Icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                onClick={() => haptic("tap")}
                className={`relative flex flex-col items-center justify-center flex-1 py-1.5 rounded-xl transition-colors duration-150 text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isActive ? "text-primary font-bold" : "text-text-muted hover:text-text"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-nav-active-pill"
                    transition={prefersReducedMotion ? { duration: 0.12 } : SPRING_TOKENS.snappy}
                    className="absolute inset-x-1.5 inset-y-1 rounded-xl bg-primary/12"
                  />
                )}
                <div className="relative z-10 flex items-center justify-center p-0.5 rounded-lg">
                  <NavIcon className="h-[19px] w-[19px]" aria-hidden="true" />
                  {item.badge && (
                    <span className="absolute -top-1.5 -right-2 bg-primary text-primary-foreground text-[9px] font-bold h-4 min-w-4 px-1 rounded-full flex items-center justify-center border border-surface">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="relative z-10 text-[10px] font-medium tracking-tight mt-0.5">
                  {item.label === "Resource Hub" ? "Resources" : item.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} />
      <MotionShowcaseModal open={motionDemoOpen} onOpenChange={setMotionDemoOpen} />
    </div>
  );
}
