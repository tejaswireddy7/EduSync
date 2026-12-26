import React, { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowClockwise, X } from "react-bootstrap-icons";
import { Button } from "@/components/ui/button";
import {
  getCurrentAppVersion,
  getLastReloadedVersion,
  IDLE_RELOAD_THRESHOLD_MS,
  isUpdateAvailable,
  markReloadedForVersion,
  type RemoteVersionManifest,
  shouldAutoReloadForUpdate,
} from "@/lib/app-version";
import {
  getRefreshInterval,
  isBackgroundRefreshPaused,
} from "@/lib/query-client";

export function UpdateBanner() {
  const currentVersion = getCurrentAppVersion();
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const lastActivityRef = useRef<number>(Date.now());
  const hiddenSinceRef = useRef<number | null>(null);

  const { data: remote } = useQuery<RemoteVersionManifest | null>({
    queryKey: ["app-version-manifest"],
    queryFn: async () => {
      if (typeof window === "undefined" || !window.fetch) return null;
      const res = await fetch(`/version.json?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (!res.ok) return null;
      return (await res.json()) as RemoteVersionManifest;
    },
    staleTime: 4 * 60 * 1000,
    refetchInterval: () => getRefreshInterval(5 * 60 * 1000),
    refetchOnWindowFocus: true,
    retry: 1,
  });

  const remoteVersion = remote?.version ?? null;
  const updateAvailable = isUpdateAvailable(currentVersion, remoteVersion);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const markActive = () => {
      lastActivityRef.current = Date.now();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenSinceRef.current = Date.now();
      } else {
        hiddenSinceRef.current = null;
        markActive();
      }
    };
    window.addEventListener("pointerdown", markActive, { passive: true });
    window.addEventListener("keydown", markActive, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("pointerdown", markActive);
      window.removeEventListener("keydown", markActive);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Safe idle/hidden auto-reload after >= 2 minutes only when no quiz/draft/dialog is active
  useEffect(() => {
    if (!updateAvailable || !remoteVersion) return;
    const checkTimer = window.setInterval(() => {
      const now = Date.now();
      const hiddenDuration =
        hiddenSinceRef.current !== null ? now - hiddenSinceRef.current : 0;
      const idleDuration = now - lastActivityRef.current;
      const hiddenOrIdleMs = Math.max(hiddenDuration, idleDuration);
      if (hiddenOrIdleMs < IDLE_RELOAD_THRESHOLD_MS) return;

      const lastReloaded = getLastReloadedVersion();
      if (
        shouldAutoReloadForUpdate({
          updateAvailable,
          hiddenOrIdleMs,
          busy: isBackgroundRefreshPaused(),
          remoteVersion,
          lastAttemptedVersion: lastReloaded,
        })
      ) {
        markReloadedForVersion(remoteVersion);
        window.location.reload();
      }
    }, 30_000);

    return () => window.clearInterval(checkTimer);
  }, [updateAvailable, remoteVersion]);

  if (!updateAvailable || !remoteVersion || dismissedVersion === remoteVersion) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-3 border-b border-primary/25 bg-primary/10 px-4 py-2 text-xs text-text"
    >
      <div className="flex items-center gap-2 font-medium min-w-0">
        <ArrowClockwise className="h-3.5 w-3.5 shrink-0 text-primary" />
        <span className="truncate">
          A new version of EduSync is available. Reload to get the latest fixes.
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <Button
          size="sm"
          className="h-7 rounded-lg px-2.5 text-[11px]"
          onClick={() => {
            markReloadedForVersion(remoteVersion);
            window.location.reload();
          }}
        >
          Reload
        </Button>
        <button
          type="button"
          aria-label="Dismiss update notice"
          onClick={() => setDismissedVersion(remoteVersion)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
