/**
 * Unified Notifications Store
 * Groups real notifications into Today / Earlier with persistent per-user read state
 * and deep-links to relevant routes.
 */

import { useEffect, useState } from "react";
import { pluralize } from "./formatters.ts";

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  group: "Today" | "Earlier";
  timeLabel: string;
  route: "/" | "/assessments" | "/chat" | "/evaluation" | "/resources" | "/profile";
  read: boolean;
}

const NOTIF_EVENT = "edusync:notifications-read-updated";

export function loadReadNotificationIds(userId?: string | null): Set<string> {
  if (typeof window === "undefined" || !window.localStorage) return new Set();
  try {
    const raw = window.localStorage.getItem(`edusync_notifications_read_${userId || "guest"}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

export function markNotificationsAsRead(userId: string | null | undefined, ids: string[]) {
  if (typeof window === "undefined" || !window.localStorage || ids.length === 0) return;
  const current = loadReadNotificationIds(userId);
  ids.forEach((id) => current.add(id));
  try {
    window.localStorage.setItem(
      `edusync_notifications_read_${userId || "guest"}`,
      JSON.stringify(Array.from(current)),
    );
    window.dispatchEvent(new CustomEvent(NOTIF_EVENT));
  } catch {}
}

export function buildNotificationsFromState(params: {
  userId?: string | null;
  streak: number;
  coursesCompleted: number;
  openAssessmentsCount: number;
  unreadMessagesCount: number;
  focusDomain?: string | null;
  readIds: Set<string>;
}): AppNotification[] {
  const {
    streak,
    coursesCompleted,
    openAssessmentsCount,
    unreadMessagesCount,
    focusDomain,
    readIds,
  } = params;

  const items: AppNotification[] = [];

  if (unreadMessagesCount > 0) {
    const id = `n_unread_msgs_${unreadMessagesCount}`;
    items.push({
      id,
      title: "Unread peer messages",
      body: `You have ${pluralize(unreadMessagesCount, "unread message")} in Study Messenger.`,
      group: "Today",
      timeLabel: "Now",
      route: "/chat",
      read: readIds.has(id),
    });
  }

  if (openAssessmentsCount > 0) {
    const id = `n_open_ass_${openAssessmentsCount}`;
    items.push({
      id,
      title: "Assessments ready",
      body: `${pluralize(openAssessmentsCount, "assessment")} waiting for your submission.`,
      group: "Today",
      timeLabel: "Today",
      route: "/assessments",
      read: readIds.has(id),
    });
  }

  if (streak > 0) {
    const id = `n_streak_${streak}`;
    items.push({
      id,
      title: "Daily study streak active",
      body: `You are on a ${pluralize(streak, "day streak", "days streak")}. Keep going!`,
      group: "Today",
      timeLabel: "Today",
      route: "/profile",
      read: readIds.has(id),
    });
  }

  if (coursesCompleted > 0) {
    const id = `n_courses_${coursesCompleted}`;
    items.push({
      id,
      title: "Course milestone reached",
      body: `Completed ${pluralize(coursesCompleted, "pathway course")}.`,
      group: "Earlier",
      timeLabel: "Earlier",
      route: "/evaluation",
      read: readIds.has(id),
    });
  }

  if (focusDomain) {
    const id = `n_domain_${focusDomain}`;
    items.push({
      id,
      title: `${focusDomain} pathway active`,
      body: `Your personalized roadmap and resources are curated for ${focusDomain}.`,
      group: "Earlier",
      timeLabel: "Earlier",
      route: "/resources",
      read: readIds.has(id),
    });
  }

  return items;
}

export function useNotifications(params: {
  userId?: string | null;
  streak: number;
  coursesCompleted: number;
  openAssessmentsCount: number;
  unreadMessagesCount: number;
  focusDomain?: string | null;
}) {
  const [readIds, setReadIds] = useState<Set<string>>(() =>
    loadReadNotificationIds(params.userId),
  );

  useEffect(() => {
    setReadIds(loadReadNotificationIds(params.userId));
    const onUpdate = () => setReadIds(loadReadNotificationIds(params.userId));
    window.addEventListener(NOTIF_EVENT, onUpdate);
    return () => window.removeEventListener(NOTIF_EVENT, onUpdate);
  }, [params.userId]);

  const notifications = buildNotificationsFromState({ ...params, readIds });
  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = () => {
    markNotificationsAsRead(
      params.userId,
      notifications.map((n) => n.id),
    );
  };

  return { notifications, unreadCount, markAllRead };
}
