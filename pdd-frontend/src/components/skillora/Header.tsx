import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Bell, ChevronRight, HouseDoor } from "react-bootstrap-icons";
import { useDashboardStore, themeColors, normalizeThemeId } from "../../lib/store";
import { useNotifications } from "../../lib/notifications-store";
import { useProgress } from "../../lib/useProgress";
import { THEMES } from "../../lib/tokens";
import { BootstrapIcon } from "../ui/BootstrapIcon";

interface HeaderProps {
  hideSurvey?: boolean;
  title?: string;
  subtitle?: string;
  breadcrumb?: string[];
  showGreeting?: boolean;
}

const PATH_METADATA: Record<string, { title: string; subtitle: string; breadcrumb: string[] }> = {
  "/assessments": {
    title: "Assessments",
    subtitle: "Track open quizzes, coding tasks, and submission deadlines.",
    breadcrumb: ["Home", "Assessments"],
  },
  "/chat": {
    title: "Messenger",
    subtitle: "Collaborate with peers and study partners in real time.",
    breadcrumb: ["Home", "Messenger"],
  },
  "/evaluation": {
    title: "Analytics",
    subtitle: "Review rubric breakdowns, mastery trends, and AI feedback.",
    breadcrumb: ["Home", "Analytics"],
  },
  "/resources": {
    title: "Resource Hub",
    subtitle: "Curated tutorials, guides, and practice materials for your track.",
    breadcrumb: ["Home", "Resource Hub"],
  },
  "/profile": {
    title: "Profile",
    subtitle: "Manage your learning track, achievements, and preferences.",
    breadcrumb: ["Home", "Profile"],
  },
  "/course-learn": {
    title: "Course Lesson",
    subtitle: "Watch lesson modules and track completion progress.",
    breadcrumb: ["Home", "Learning", "Lesson"],
  },
};

export function Header({
  title,
  subtitle,
  breadcrumb,
  showGreeting,
}: HeaderProps) {
  const store = useDashboardStore();
  const progress = useProgress();
  const userName = progress.userName;
  const [showNotifications, setShowNotifications] = React.useState(false);

  const openAssessmentsCount = React.useMemo(() => {
    if (typeof window === "undefined" || !window.localStorage || !progress.userId) return 0;
    const domain = store.surveyAnswers?.focusDomain || "Mobile";
    try {
      const raw = window.localStorage.getItem(`assessments_${progress.userId}_${domain}`);
      if (!raw) return 0;
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list.filter((a: any) => a.status !== "submitted").length : 0;
    } catch {
      return 0;
    }
  }, [progress.userId, store.surveyAnswers?.focusDomain]);

  const { notifications, unreadCount, markAllRead } = useNotifications({
    userId: progress.userId,
    streak: progress.streak,
    coursesCompleted: progress.coursesCompleted,
    openAssessmentsCount,
    unreadMessagesCount: 0,
    focusDomain: store.surveyAnswers?.focusDomain,
  });

  const themeId = normalizeThemeId(store.appTheme);
  const themeDef = THEMES[themeId];
  const currentColors = themeColors[themeId] || themeColors.aurora;
  const isDark = themeDef.isDark;

  const pathname =
    Platform.OS === "web" && typeof window !== "undefined" ? window.location.pathname : "/";
  const routeMeta = PATH_METADATA[pathname];

  const isDashboard =
    showGreeting !== undefined ? showGreeting : !title && (pathname === "/" || !routeMeta);
  const resolvedTitle = title || routeMeta?.title || "Dashboard";
  const resolvedSubtitle = subtitle || routeMeta?.subtitle;
  const resolvedBreadcrumb = breadcrumb || routeMeta?.breadcrumb || ["Home", resolvedTitle];

  const getGreeting = () => {
    const hrs = new Date().getHours();
    if (hrs < 12) return "Good morning";
    if (hrs < 18) return "Good afternoon";
    return "Good evening";
  };

  if (Platform.OS === "web") {
    return (
      <div className="relative z-20 mb-5 flex flex-wrap items-start justify-between gap-4 pt-1">
        <div className="min-w-0 flex-1">
          {isDashboard ? (
            <>
              <div className="flex items-center gap-2 text-xs font-medium text-text-muted">
                <span>{getGreeting()}</span>
                <span className="h-1 w-1 rounded-full bg-border" aria-hidden="true" />
                <span>
                  {new Date().toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-text sm:text-[26px]">
                Welcome back, {userName}
              </h2>
            </>
          ) : (
            <>
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-text-muted">
                <HouseDoor className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {resolvedBreadcrumb.map((crumb, idx) => (
                  <React.Fragment key={`${crumb}-${idx}`}>
                    {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />}
                    <span
                      className={
                        idx === resolvedBreadcrumb.length - 1
                          ? "font-semibold text-text"
                          : "font-medium"
                      }
                    >
                      {crumb}
                    </span>
                  </React.Fragment>
                ))}
              </nav>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-text">
                {resolvedTitle}
              </h2>
              {resolvedSubtitle && (
                <p className="mt-0.5 text-sm text-text-muted">{resolvedSubtitle}</p>
              )}
            </>
          )}
        </div>

        <div className="relative flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const nextOpen = !showNotifications;
              setShowNotifications(nextOpen);
              if (nextOpen) markAllRead();
            }}
            aria-label="Toggle notifications"
            aria-expanded={showNotifications}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-text shadow-xs transition-colors hover:bg-surface-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-danger" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-12 z-50 w-72 rounded-2xl border border-border bg-surface p-3 shadow-lg">
              <div className="mb-2 flex items-center justify-between border-b border-border pb-2">
                <span className="font-display text-xs font-bold text-text">Notifications</span>
                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  className="rounded-md px-1.5 py-0.5 text-xs font-semibold text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="space-y-1.5">
                {notifications.length === 0 ? (
                  <p className="py-3 text-center text-xs text-text-muted">All caught up!</p>
                ) : (
                  notifications.map((n) => (
                    <a
                      key={n.id}
                      href={n.route}
                      onClick={() => setShowNotifications(false)}
                      className={`block rounded-lg p-2 transition-colors hover:bg-surface-2 ${!n.read ? "bg-primary/10" : "bg-surface-2/40"}`}
                    >
                      <p className="text-xs font-semibold leading-snug text-text">{n.title}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-text-muted">{n.body}</p>
                    </a>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.greetingContainer}>
        {isDashboard ? (
          <>
            <View style={styles.metaRow}>
              <Text style={[styles.metaText, { color: currentColors.subtext }]}>{getGreeting()}</Text>
              <View style={[styles.dot, { backgroundColor: currentColors.border }]} />
              <Text style={[styles.metaText, { color: currentColors.subtext }]}>
                {new Date().toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <Text style={[styles.welcomeText, { color: currentColors.text }]}>
                Welcome back, {userName}
              </Text>
            </View>
          </>
        ) : (
          <>
            <View style={styles.metaRow}>
              <Text style={[styles.metaText, { color: currentColors.subtext }]}>
                {resolvedBreadcrumb.join(" / ")}
              </Text>
            </View>
            <Text style={[styles.welcomeText, { color: currentColors.text }]}>{resolvedTitle}</Text>
          </>
        )}
      </View>

      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[
            styles.iconButton,
            { backgroundColor: currentColors.card, borderColor: currentColors.border },
          ]}
          onPress={() => setShowNotifications(!showNotifications)}
        >
          <BootstrapIcon name="bell" size={20} color={currentColors.text} />
          <View style={styles.badge} />
        </TouchableOpacity>

        <LinearGradient
          colors={[currentColors.warning, currentColors.danger]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.streakPill}
        >
          <Text style={styles.streakText}>{store.user?.streak ?? 0}</Text>
        </LinearGradient>

        {showNotifications && (
          <View
            style={[
              styles.notificationsContainer,
              { backgroundColor: currentColors.card, borderColor: currentColors.border },
            ]}
          >
            <View style={[styles.notifHeader, { borderBottomColor: currentColors.divider }]}>
              <Text style={[styles.notifTitle, { color: currentColors.text }]}>Notifications</Text>
              <TouchableOpacity onPress={() => setShowNotifications(false)}>
                <Text style={{ fontSize: 13, color: currentColors.subtext, fontWeight: "700" }}>
                  ✕
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.notifList}>
              {notifications.map((n) => (
                <View
                  key={n.id}
                  style={[
                    styles.notifItem,
                    !n.read && {
                      backgroundColor: isDark
                        ? "rgba(129, 140, 248, 0.1)"
                        : "rgba(99, 102, 241, 0.05)",
                    },
                  ]}
                >
                  <Text style={[styles.notifText, { color: currentColors.text }]}>{n.body}</Text>
                  <Text style={[styles.notifTime, { color: currentColors.subtext }]}>{n.timeLabel}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    marginTop: 10,
    zIndex: 100,
    position: "relative",
  },
  greetingContainer: {
    flex: 1,
    paddingRight: 8,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  metaText: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: "500",
  },
  dot: {
    height: 4,
    width: 4,
    borderRadius: 2,
    backgroundColor: "#94a3b8",
    marginHorizontal: 6,
  },
  welcomeText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0f172a",
    marginTop: 2,
  },
  actionsContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconButton: {
    height: 40,
    width: 40,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  badge: {
    position: "absolute",
    top: 10,
    right: 10,
    height: 8,
    width: 8,
    borderRadius: 4,
    backgroundColor: "#ef4444",
  },
  streakPill: {
    flexDirection: "row",
    alignItems: "center",
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 10,
    gap: 2,
  },
  streakText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  notificationsContainer: {
    position: "absolute",
    top: 50,
    right: 0,
    width: 260,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 12,
    zIndex: 1000,
    ...Platform.select({
      ios: {
        shadowColor: "#0f172a",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: {
        elevation: 5,
      },
      web: {
        boxShadow: "0 10px 15px -3px rgba(15, 23, 42, 0.08)",
      },
    }),
  },
  notifHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    paddingBottom: 8,
    marginBottom: 8,
  },
  notifTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0f172a",
  },
  notifList: {
    gap: 8,
  },
  notifItem: {
    padding: 6,
    borderRadius: 8,
  },
  notifText: {
    fontSize: 11,
    color: "#334155",
    lineHeight: 14,
  },
  notifTime: {
    fontSize: 9,
    color: "#94a3b8",
    marginTop: 2,
  },
});
