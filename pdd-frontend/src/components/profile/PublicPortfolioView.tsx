import React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  BoxArrowUpRight,
  BriefcaseFill,
  Fire,
  GeoAlt,
  Github,
  Globe,
  JournalCheck,
  LightningChargeFill,
  Linkedin,
  PatchCheckFill,
  PersonXFill,
  ShieldLockFill,
  TrophyFill,
} from "react-bootstrap-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import {
  evaluatePortfolioAccess,
  sanitizeHttpsUrl,
  type PublicPortfolioRecord,
} from "@/lib/public-portfolio";
import { COVER_PRESETS } from "./ProfileTypes";

export interface PublicPortfolioViewProps {
  username: string;
  loading: boolean;
  record: PublicPortfolioRecord | null;
  viewerUserId?: string | null;
  viewerIsAcceptedConnection?: boolean;
  isAuthenticated?: boolean;
}

export function PublicPortfolioView({
  username,
  loading,
  record,
  viewerUserId,
  viewerIsAcceptedConnection = false,
  isAuthenticated = false,
}: PublicPortfolioViewProps) {
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="h-44 w-full animate-pulse rounded-[24px] bg-surface-2" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-24 animate-pulse rounded-2xl bg-surface-2" />
          ))}
        </div>
        <div className="h-56 animate-pulse rounded-[24px] bg-surface-2" />
      </div>
    );
  }

  const access = evaluatePortfolioAccess(record, viewerUserId, {
    viewerIsAcceptedConnection,
  });

  if (access.status === "not_found") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<PersonXFill className="h-7 w-7 text-text-muted" />}
          title="Portfolio not found"
          description={`No learner portfolio exists at /u/${username}. Check the handle or explore EduSync.`}
          primaryAction={{
            label: isAuthenticated ? "Back to Dashboard" : "Go to EduSync",
            onClick: () => void navigate({ to: "/" }),
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      </div>
    );
  }

  if (access.status === "private") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<ShieldLockFill className="h-7 w-7 text-warning" />}
          title={
            access.reason === "connections"
              ? "Connections-only portfolio"
              : "This portfolio is private"
          }
          description={
            access.reason === "connections"
              ? `@${access.username} shares this portfolio only with accepted peer connections.`
              : `@${access.username} has restricted public viewing of their portfolio. Sign in as the owner to preview it.`
          }
          primaryAction={{
            label: isAuthenticated ? "Back to Dashboard" : "Sign in to EduSync",
            onClick: () => void navigate({ to: "/" }),
            variant: "outline",
            icon: <ArrowLeft className="h-4 w-4" />,
          }}
        />
      </div>
    );
  }

  const { portfolio, isOwner } = access;
  const safeGithubUrl = sanitizeHttpsUrl(portfolio.github_url);
  const safeLinkedinUrl = sanitizeHttpsUrl(portfolio.linkedin_url);
  const safeWebsiteUrl = sanitizeHttpsUrl(portfolio.website_url);
  const coverGradient = COVER_PRESETS[0].gradient;
  const initials = (portfolio.name || portfolio.username || "E")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {isOwner && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/8 px-4 py-3 text-xs">
          <div className="flex items-center gap-2 font-medium text-text">
            <PatchCheckFill className="h-4 w-4 text-primary shrink-0" />
            <span>
              Viewing <code className="font-mono">/u/{portfolio.username}</code> (visibility:{" "}
              <strong className="capitalize">{portfolio.visibility}</strong>)
            </span>
          </div>
          <Link to="/profile">
            <Button size="sm" variant="outline" className="rounded-xl h-8 text-xs">
              Edit in Profile
            </Button>
          </Link>
        </div>
      )}

      {/* Hero Card — strictly zero email exposure */}
      <section className="overflow-hidden rounded-[24px] border border-border bg-surface shadow-sm">
        <div className="h-36 sm:h-44 w-full" style={{ background: coverGradient }} />
        <div className="px-5 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-4 border-surface bg-primary/15 font-display text-2xl font-extrabold text-primary shadow-md">
                {initials}
              </div>
              <div className="pb-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-extrabold tracking-tight text-text">
                    {portfolio.name}
                  </h1>
                  <span className="text-xs font-medium text-text-muted">@{portfolio.username}</span>
                </div>
                {portfolio.headline && (
                  <p className="text-sm font-medium text-text-muted">{portfolio.headline}</p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {portfolio.focus_domain && (
                <Badge variant="default" size="sm">
                  {portfolio.focus_domain}
                </Badge>
              )}
              {portfolio.proficiency && (
                <Badge variant="secondary" size="sm">
                  {portfolio.proficiency}
                </Badge>
              )}
              {portfolio.open_to_opportunities && (
                <Badge variant="success" size="sm" className="gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-success" />
                  <span>Open to opportunities</span>
                </Badge>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-text-muted">
            {portfolio.location && (
              <span className="inline-flex items-center gap-1.5">
                <GeoAlt className="h-3.5 w-3.5" />
                {portfolio.location}
              </span>
            )}
            {portfolio.target_role && (
              <span className="inline-flex items-center gap-1.5">
                <BriefcaseFill className="h-3.5 w-3.5 text-primary" />
                Target: {portfolio.target_role}
              </span>
            )}
          </div>

          {portfolio.bio && (
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-text">{portfolio.bio}</p>
          )}

          {(safeGithubUrl || safeLinkedinUrl || safeWebsiteUrl) && (
            <div className="mt-5 flex flex-wrap gap-2">
              {safeGithubUrl && (
                <a
                  href={safeGithubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-text hover:border-primary/40"
                >
                  <Github className="h-3.5 w-3.5" />
                  <span>GitHub</span>
                  <BoxArrowUpRight className="h-3 w-3 text-text-muted" />
                </a>
              )}
              {safeLinkedinUrl && (
                <a
                  href={safeLinkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-text hover:border-primary/40"
                >
                  <Linkedin className="h-3.5 w-3.5 text-primary" />
                  <span>LinkedIn</span>
                  <BoxArrowUpRight className="h-3 w-3 text-text-muted" />
                </a>
              )}
              {safeWebsiteUrl && (
                <a
                  href={safeWebsiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-text hover:border-primary/40"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Website</span>
                  <BoxArrowUpRight className="h-3 w-3 text-text-muted" />
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Stats Strip */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <LightningChargeFill className="h-4 w-4 text-primary" />
            <span>Total XP</span>
          </div>
          <p className="mt-1 font-display text-2xl font-extrabold text-text tabular-nums">
            {portfolio.xp.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <Fire className="h-4 w-4 text-warning" />
            <span>Streak</span>
          </div>
          <p className="mt-1 font-display text-2xl font-extrabold text-text tabular-nums">
            {portfolio.streak} {portfolio.streak === 1 ? "day" : "days"}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <JournalCheck className="h-4 w-4 text-success" />
            <span>Courses completed</span>
          </div>
          <p className="mt-1 font-display text-2xl font-extrabold text-text tabular-nums">
            {portfolio.courses_completed}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <PatchCheckFill className="h-4 w-4 text-accent" />
            <span>Career Fit Score</span>
          </div>
          {portfolio.show_scores ? (
            <p className="mt-1 font-display text-2xl font-extrabold text-text tabular-nums">
              {typeof portfolio.career_fit_score === "number"
                ? `${portfolio.career_fit_score}%`
                : "Not enough data"}
            </p>
          ) : (
            <p className="mt-1.5 text-xs font-medium text-text-muted">Hidden by learner</p>
          )}
        </div>
      </section>

      {/* Skills + Projects */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-[24px] border border-border bg-surface p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-text">Skills</h2>
          {portfolio.skills.length === 0 ? (
            <p className="mt-3 text-sm text-text-muted">No skills added yet.</p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              {portfolio.skills.map((skill, idx) => (
                <div
                  key={skill.id || `${skill.name}-${idx}`}
                  className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-text"
                >
                  <span>{skill.name}</span>
                  <span className="inline-flex gap-0.5" aria-hidden="true">
                    {[1, 2, 3].map((dot) => (
                      <span
                        key={dot}
                        className={`h-1.5 w-1.5 rounded-full ${
                          dot <= (skill.proficiency || 1) ? "bg-primary" : "bg-border"
                        }`}
                      />
                    ))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-[24px] border border-border bg-surface p-6 lg:col-span-7">
          <h2 className="font-display text-lg font-bold text-text">Projects</h2>
          {portfolio.projects.length === 0 ? (
            <p className="mt-3 text-sm text-text-muted">No portfolio projects published yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {portfolio.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="rounded-2xl border border-border bg-surface-2/60 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-text">{proj.title}</h3>
                    {proj.status && (
                      <Badge
                        variant={proj.status === "completed" ? "success" : "secondary"}
                        size="sm"
                      >
                        {proj.status === "completed" ? "Completed" : "In progress"}
                      </Badge>
                    )}
                  </div>
                  {proj.description && (
                    <p className="text-xs leading-relaxed text-text-muted">{proj.description}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {proj.tech.map((t) => (
                        <span
                          key={t}
                          className="rounded-md bg-surface px-2 py-0.5 text-[11px] font-medium text-text-muted border border-border"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      {sanitizeHttpsUrl(proj.githubUrl) && (
                        <a
                          href={sanitizeHttpsUrl(proj.githubUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <Github className="h-3.5 w-3.5" />
                          <span>Code</span>
                        </a>
                      )}
                      {sanitizeHttpsUrl(proj.liveUrl) && (
                        <a
                          href={sanitizeHttpsUrl(proj.liveUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <span>Demo</span>
                          <BoxArrowUpRight className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Achievements */}
      <section className="rounded-[24px] border border-border bg-surface p-6">
        <div className="flex items-center gap-2">
          <TrophyFill className="h-4 w-4 text-warning" />
          <h2 className="font-display text-lg font-bold text-text">Earned Badges</h2>
        </div>
        {portfolio.badges.length === 0 ? (
          <p className="mt-3 text-sm text-text-muted">No badges unlocked yet.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {portfolio.badges.map((b, i) => (
              <div
                key={`${b.title}-${i}`}
                className="flex items-start gap-3 rounded-2xl border border-border bg-surface-2/60 p-3.5"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
                  <TrophyFill className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-text">{b.title}</p>
                  {b.requirement && (
                    <p className="text-xs text-text-muted line-clamp-2">{b.requirement}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
