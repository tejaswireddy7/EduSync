import React, { useEffect, useState } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { MortarboardFill } from "react-bootstrap-icons";
import { PublicPortfolioView } from "@/components/profile/PublicPortfolioView";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { Button } from "@/components/ui/button";
import {
  loadPublicPortfolioLocal,
  type PublicPortfolioRecord,
} from "@/lib/public-portfolio";
import { useDashboardStore } from "@/lib/store";
import {
  checkAcceptedPeerConnection,
  fetchPublicPortfolioByUsername,
} from "@/lib/supabase-db";

export default function PublicPortfolioScreen() {
  const { username } = useParams({ strict: false }) as { username?: string };
  const cleanHandle = (username || "").trim().toLowerCase();
  const store = useDashboardStore();
  const [loading, setLoading] = useState(true);
  const [record, setRecord] = useState<PublicPortfolioRecord | null>(null);
  const [isAcceptedConnection, setIsAcceptedConnection] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setIsAcceptedConnection(false);
    (async () => {
      try {
        const remote = cleanHandle
          ? await fetchPublicPortfolioByUsername(cleanHandle)
          : null;
        const resolved =
          remote || (cleanHandle ? loadPublicPortfolioLocal(cleanHandle) : null);
        let connected = false;
        if (
          resolved &&
          resolved.visibility === "connections" &&
          resolved.user_id &&
          store.user?.id &&
          store.user.id !== resolved.user_id
        ) {
          connected = await checkAcceptedPeerConnection(store.user.id, resolved.user_id);
        }
        if (!cancelled) {
          setRecord(resolved);
          setIsAcceptedConnection(connected);
        }
      } catch {
        if (!cancelled) {
          setRecord(cleanHandle ? loadPublicPortfolioLocal(cleanHandle) : null);
          setIsAcceptedConnection(false);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cleanHandle, store.user?.id]);

  const isAuthenticated = Boolean(store.user && store.token);

  return (
    <div className="min-h-[100dvh] bg-background text-text">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2 font-display text-base font-extrabold text-text">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <MortarboardFill className="h-4 w-4" />
            </span>
            <span>EduSync</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeSwitcher compact />
            <Link to="/">
              <Button size="sm" variant="outline" className="rounded-xl">
                {isAuthenticated ? "Dashboard" : "Sign in"}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        <PublicPortfolioView
          username={cleanHandle || "student"}
          loading={loading}
          record={record}
          viewerUserId={store.user?.id || null}
          viewerIsAcceptedConnection={isAcceptedConnection}
          isAuthenticated={isAuthenticated}
        />
      </main>
    </div>
  );
}
