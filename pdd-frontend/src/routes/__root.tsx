import React, { Suspense, useState, useEffect, useCallback, useRef } from "react";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { createRootRoute, Outlet, Link, useLocation, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen, Sparkles, WifiOff, Zap } from "lucide-react";
import {
  BarChart,
  BarChartFill,
  Bell,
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
import { useProgress } from "../lib/useProgress";
import { useNotifications } from "../lib/notifications-store";
import { supabase } from "../lib/supabase";
import {
  fetchDBAllIncomingUnreadCount,
  fetchDBAssessments,
  fetchDBResources,
} from "../lib/supabase-db";
import { ThemeProvider } from "../lib/theme";
import { PreferencesProvider, usePreferences } from "../lib/preferences";
import { SPRING_TOKENS } from "../lib/motion";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { CommandPalette, CommandPaletteTrigger } from "../components/CommandPalette";
import { XpHistoryDrawer } from "../components/XpHistoryDrawer";
import { TooltipProvider } from "../components/ui/tooltip";
import { Toaster } from "../components/ui/toast";
import { Button } from "../components/ui/button";
import { AnimatedNumber, PageTransition, StreakFlame } from "../components/motion";
import { MotionShowcaseModal } from "../components/motion/MotionShowcaseModal";
import { AppErrorBoundary, DashboardPendingSkeleton, ProfilePendingSkeleton } from "../components/RouteFallbacks";
import { useScrollToTop } from "../hooks/use-scroll-reset";
import { getRefreshInterval, queryClient } from "../lib/query-client";
import { UpdateBanner } from "../components/UpdateBanner";

const MemoizedOutlet = React.memo(function MemoizedOutlet() {
  return <Outlet />;
});

export const Route = createRootRoute({
  component: RootLayout,
});

function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <ThemeProvider>
          <TooltipProvider delayDuration={200}>
            <AppErrorBoundary>
              <RootShell />
            </AppErrorBoundary>
            <Toaster position="bottom-right" />
          </TooltipProvider>
        </ThemeProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  );
}

function RootShell() {
  const store = useDashboardStore();
  const progress = useProgress();
  const navigate = useNavigate();
  const { prefersReducedMotion, haptic } = usePreferences();
  const isAuthenticated = store.user !== null;

  const [openAssessmentsCount, setOpenAssessmentsCount] = useState(0);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [newResourcesCount, setNewResourcesCount] = useState(0);
  const [commandOpen, setCommandOpen] = useState(false);
  const [motionDemoOpen, setMotionDemoOpen] = useState(false);
  const [xpDrawerOpen, setXpDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== "undefined" ? !navigator.onLine : false,
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.localStorage) return false;
    return window.localStorage.getItem("edusync_sidebar_collapsed") === "true";
  });

  const location = useLocation();
  const mainScrollRef = useRef<HTMLElement>(null);

  useScrollToTop(location.pathname, mainScrollRef, { focusHeading: true });

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem("edusync_sidebar_collapsed", String(next));
      }
      return next;
    });
  }, []);

  // Offline / online status detection
  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  // Keyboard shortcut: Ctrl/Cmd + B toggles desktop sidebar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleSidebar]);

  // 1. Live Assessments badge (TanStack Query + Realtime invalidation, read-only)
  const { refetch: refetchAssessmentsBadge } = useQuery({
    queryKey: [
      "badge",
      "assessments",
      store.user?.id || "anon",
      store.surveyAnswers?.focusDomain || "Mobile",
      store.surveyAnswers?.proficiency || "Beginner",
      store.submittedAssessmentId || "",
      store.enrolledCourses?.length || 0,
    ],
    enabled: Boolean(store.user?.id),
    staleTime: 30_000,
    refetchInterval: () => getRefreshInterval(60_000),
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const uid = user?.id || store.user?.id;
      if (!uid) return 0;
      const focusDomain = store.surveyAnswers?.focusDomain || "Mobile";
      const proficiency = store.surveyAnswers?.proficiency || "Beginner";
      const list = await fetchDBAssessments(uid, focusDomain, proficiency);
      const openCount = list.filter((a: any) => a.status !== "submitted").length;
      setOpenAssessmentsCount(openCount);
      return openCount;
    },
  });

  useEffect(() => {
    if (!store.user?.id) {
      setOpenAssessmentsCount(0);
      return;
    }
    const onAssessmentsChanged = () => {
      void refetchAssessmentsBadge();
    };
    window.addEventListener("edusync:assessments-updated", onAssessmentsChanged);

    const assChannel = supabase
      .channel(`sidebar_assessments_${store.user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "assessments",
          filter: `user_id=eq.${store.user.id}`,
        },
        () => void refetchAssessmentsBadge(),
      )
      .subscribe();

    return () => {
      window.removeEventListener("edusync:assessments-updated", onAssessmentsChanged);
      supabase.removeChannel(assChannel);
    };
  }, [store.user?.id, refetchAssessmentsBadge]);

  // 2. Realtime Messenger unread badge (TanStack Query + Realtime peer_messages)
  const { refetch: refetchUnreadBadge } = useQuery({
    queryKey: ["badge", "unread-messages", store.user?.id || "anon"],
    enabled: Boolean(store.user?.id),
    staleTime: 10_000,
    refetchInterval: () => getRefreshInterval(15_000),
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const uid = user?.id || store.user?.id;
      if (!uid) return 0;
      const count = await fetchDBAllIncomingUnreadCount(uid);
      setUnreadMessagesCount(count);
      return count;
    },
  });

  useEffect(() => {
    if (!store.user?.id) {
      setUnreadMessagesCount(0);
      return;
    }
    const msgChannel = supabase
      .channel(`sidebar_unread_messages_${store.user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "peer_messages" },
        () => void refetchUnreadBadge(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(msgChannel);
    };
  }, [store.user?.id, refetchUnreadBadge]);

  // 3. Resources badge (TanStack Query on route change + focus + 5 min interval)
  useQuery({
    queryKey: ["badge", "resources", store.user?.id || "anon", location.pathname],
    enabled: Boolean(store.user?.id),
    staleTime: 2 * 60_000,
    refetchInterval: () => getRefreshInterval(5 * 60_000),
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const uid = user?.id || store.user?.id;
      if (!uid) return 0;

      const dbRes = await fetchDBResources();
      const seenKey = `seen_resources_${uid}`;
      const seenStr = localStorage.getItem(seenKey);
      const seenIds = seenStr ? JSON.parse(seenStr) : [];
      const seenSet = new Set(seenIds);
      const newResources = dbRes.filter((r: any) => r.id && !seenSet.has(r.id));

      if (location.pathname.startsWith("/resources")) {
        const allIds = dbRes.map((r: any) => r.id).filter(Boolean);
        localStorage.setItem(seenKey, JSON.stringify(allIds));
        setNewResourcesCount(0);
        return 0;
      }
      setNewResourcesCount(newResources.length);
      return newResources.length;
    },
  });

  useEffect(() => {
    if (!store.user?.id) {
      setNewResourcesCount(0);
    }
  }, [store.user?.id]);

  const {
    notifications,
    unreadCount: unreadNotifCount,
    markAllRead: markAllNotifsRead,
  } = useNotifications({
    userId: progress.userId,
    streak: progress.streak,
    coursesCompleted: progress.coursesCompleted,
    openAssessmentsCount,
    unreadMessagesCount,
    focusDomain: store.surveyAnswers?.focusDomain,
  });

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

  if (location.pathname.startsWith("/u/")) {
    return (
      <div className="min-h-[100dvh] w-full max-w-full overflow-x-clip bg-background font-sans text-text antialiased">
        <AppErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<ProfilePendingSkeleton />}>
            <MemoizedOutlet />
          </Suspense>
        </AppErrorBoundary>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="relative min-h-[100dvh] w-full max-w-full overflow-x-clip bg-background text-text">
        <AuthScreen onSuccess={() => { }} />
      </div>
    );
  }

  if (location.pathname.startsWith("/onboarding")) {
    return (
      <div className="min-h-[100dvh] w-full max-w-full overflow-x-clip bg-background font-sans text-text antialiased">
        <AppErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<DashboardPendingSkeleton />}>
            <MemoizedOutlet />
          </Suspense>
        </AppErrorBoundary>
      </div>
    );
  }

  const todayNotifs = notifications.filter((n) => n.group === "Today");
  const earlierNotifs = notifications.filter((n) => n.group === "Earlier");

  return (
    <div className="flex h-screen w-full max-w-full overflow-hidden bg-background font-sans text-text antialiased">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex md:flex-col border-r border-border bg-surface shadow-xs shrink-0 transition-[width] duration-200 ${sidebarCollapsed ? "md:w-[76px]" : "md:w-64"
          }`}
      >
        <div className="flex h-16 items-center justify-between px-4 border-b border-border">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              className="h-9 w-9 rounded-xl object-contain shadow-xs bg-primary/10 shrink-0"
              alt="EduSync Logo"
            />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <h1 className="font-display text-base font-bold tracking-tight text-text truncate">
                  EduSync
                </h1>
                <p className="text-[10px] font-semibold tracking-wider text-text-muted uppercase truncate">
                  Student Pathway
                </p>
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
            title="Toggle sidebar (Ctrl+B)"
            className="h-8 w-8 p-0 rounded-lg shrink-0"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>
        </div>

        <nav className="flex-1 space-y-1 px-2.5 py-5 overflow-y-auto" aria-label="Primary">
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
                aria-current={isActive ? "page" : undefined}
                title={sidebarCollapsed ? item.label : undefined}
                onClick={() => haptic("tap")}
                className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface ${sidebarCollapsed ? "justify-center" : ""
                  } ${isActive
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
                {!sidebarCollapsed && (
                  <>
                    <span className="relative z-10 flex-1 truncate">{item.label}</span>
                    {item.badge && (
                      <span className="relative z-10 bg-primary/15 text-primary text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
                {sidebarCollapsed && item.badge && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border bg-surface-2/40">
          <div className={`flex items-center gap-3 min-w-0 ${sidebarCollapsed ? "justify-center" : ""}`}>
            <div className="h-9 w-9 rounded-full bg-primary/15 flex items-center justify-center text-sm font-semibold text-primary uppercase shrink-0">
              {(store.user?.name || "Student")
                .split(" ")
                .map((n: string) => n[0])
                .join("")
                .substring(0, 2) || "S"}
            </div>
            {!sidebarCollapsed && (
              <div className="truncate">
                <p className="text-xs font-semibold truncate text-text">
                  {store.user?.name || "Student"}
                </p>
                <p className="text-[11px] text-text-muted truncate">
                  {store.user?.email || "student@edusync.ai"}
                </p>
              </div>
            )}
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

          <div className="flex items-center gap-2 ml-auto relative">
            <div className="md:hidden">
              <CommandPaletteTrigger onClick={() => setCommandOpen(true)} />
            </div>

            {/* Unified Notification Bell (grouped Today / Earlier, persistent read state, deep-links) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next) markAllNotifsRead();
                }}
                aria-label="Open notifications"
                aria-expanded={notifOpen}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-2/70 text-text hover:bg-surface-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadNotifCount > 0 && (
                  <span
                    aria-label={`${unreadNotifCount} unread notifications`}
                    className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger"
                  />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-11 z-50 w-80 rounded-2xl border border-border bg-surface p-3 shadow-xl space-y-2.5">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="font-display text-xs font-bold text-text">
                      Notifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="rounded px-1.5 py-0.5 text-xs font-semibold text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
                    >
                      Close
                    </button>
                  </div>

                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-text-muted">All caught up!</p>
                  ) : (
                    <div className="max-h-72 overflow-y-auto space-y-3">
                      {todayNotifs.length > 0 && (
                        <div className="space-y-1">
                          <span className="px-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            Today
                          </span>
                          {todayNotifs.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate({ to: n.route as any });
                              }}
                              className="block w-full rounded-xl bg-surface-2/50 p-2.5 text-left hover:bg-surface-2 transition-colors cursor-pointer"
                            >
                              <p className="text-xs font-bold text-text">{n.title}</p>
                              <p className="mt-0.5 text-[11px] text-text-muted">{n.body}</p>
                            </button>
                          ))}
                        </div>
                      )}
                      {earlierNotifs.length > 0 && (
                        <div className="space-y-1">
                          <span className="px-1 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            Earlier
                          </span>
                          {earlierNotifs.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate({ to: n.route as any });
                              }}
                              className="block w-full rounded-xl bg-surface-2/40 p-2.5 text-left hover:bg-surface-2 transition-colors cursor-pointer"
                            >
                              <p className="text-xs font-bold text-text">{n.title}</p>
                              <p className="mt-0.5 text-[11px] text-text-muted">{n.body}</p>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Clickable XP Ledger Chip */}
            <button
              type="button"
              onClick={() => setXpDrawerOpen(true)}
              aria-label="Open XP history and career score details"
              className="hidden lg:flex items-center gap-1.5 rounded-full border border-border bg-surface-2/70 px-3 py-1 text-xs font-semibold text-text hover:border-primary/40 hover:bg-surface-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Zap className="h-3.5 w-3.5 text-primary" />
              <AnimatedNumber value={progress.xp} suffix=" XP" />
            </button>

            {/* Single Global Streak Chip -> opens Streak section on Profile */}
            <button
              type="button"
              onClick={() => navigate({ to: "/profile" })}
              aria-label={`${progress.streak} day streak details`}
              className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
            >
              <StreakFlame streak={progress.streak} compact />
            </button>

            {import.meta.env.DEV && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMotionDemoOpen(true)}
                className="rounded-xl gap-1.5 h-9"
                title="Open Motion Lab"
              >
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span className="hidden sm:inline text-xs font-semibold">Motion Lab</span>
              </Button>
            )}

            <ThemeSwitcher />
          </div>
        </header>

        <UpdateBanner />

        <main ref={mainScrollRef} className="flex-1 overflow-y-auto overflow-x-hidden pb-20 md:pb-0">
          {isOffline && (
            <div
              role="status"
              className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-danger/40 bg-danger/10 px-4 py-2 text-xs font-semibold text-danger md:mx-6"
            >
              <WifiOff className="h-4 w-4 shrink-0" />
              <span>You appear to be offline. Cached views remain accessible and updates will sync when reconnected.</span>
            </div>
          )}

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
          <AppErrorBoundary resetKey={location.pathname}>
            <PageTransition routeKey={location.pathname}>
              <Suspense fallback={<DashboardPendingSkeleton />}>
                <MemoizedOutlet />
              </Suspense>
            </PageTransition>
          </AppErrorBoundary>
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
                aria-current={isActive ? "page" : undefined}
                onClick={() => haptic("tap")}
                className={`relative flex flex-col items-center justify-center flex-1 py-1.5 rounded-xl transition-colors duration-150 text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isActive ? "text-primary font-bold" : "text-text-muted hover:text-text"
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
                    <span className="absolute -top-1.5 -right-2 bg-primary text-primary-foreground text-[9px] font-bold h-4 min-w-4 px-1 rounded-full flex items-center justify-center border border-surface tabular-nums">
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
      <XpHistoryDrawer open={xpDrawerOpen} onOpenChange={setXpDrawerOpen} />
    </div>
  );
}
