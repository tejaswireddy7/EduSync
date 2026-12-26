import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  BriefcaseFill,
  CameraFill,
  Check2,
  Download,
  Envelope,
  Eye,
  GeoAlt,
  Github,
  Globe,
  Linkedin,
  Palette,
  Pencil,
  PlusLg,
  Share,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { sanitizeHttpsUrl } from "@/lib/public-portfolio";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { COVER_PRESETS, CoverPresetId, ProfileExtensionState } from "./ProfileTypes";

export interface ProfileHeroProps {
  name: string;
  level: number;
  focusDomain: string;
  proficiency: string;
  ext: ProfileExtensionState;
  recruiterPreview: boolean;
  onToggleRecruiterPreview: () => void;
  onChangeCover: (preset: CoverPresetId) => void;
  onOpenAvatarCrop: () => void;
  onOpenEdit: (focusSection?: "basics" | "links") => void;
  onOpenShare: () => void;
  onDownloadResume: () => void;
  onToggleOpenToWork: (next: boolean) => void;
  onContactClick: () => void;
}

export function ProfileHero({
  name,
  level,
  focusDomain,
  proficiency,
  ext,
  recruiterPreview,
  onToggleRecruiterPreview,
  onChangeCover,
  onOpenAvatarCrop,
  onOpenEdit,
  onOpenShare,
  onDownloadResume,
  onToggleOpenToWork,
  onContactClick,
}: ProfileHeroProps) {
  const { prefersReducedMotion, haptic } = usePreferences();
  const [bioExpanded, setBioExpanded] = useState(false);

  const initials =
    name
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() || "ST";

  const activeCover =
    COVER_PRESETS.find((c) => c.id === ext.coverPreset) || COVER_PRESETS[0];

  const bioText = ext.bio.trim();

  return (
    <section
      aria-label="Profile overview"
      className="overflow-hidden rounded-[24px] border border-border bg-surface shadow-sm"
    >
      {/* 160px COVER BANNER (Theme-token gradient + subtle SVG mesh pattern, zero stock photos) */}
      <div
        className="relative h-40 w-full overflow-hidden border-b border-border"
        style={{ background: activeCover.gradient }}
      >
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-35"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id="profile-hero-mesh"
              width="28"
              height="28"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="1.2" fill="var(--primary)" opacity="0.35" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#profile-hero-mesh)" />
        </svg>

        {/* Ambient radial highlight */}
        <motion.div
          aria-hidden="true"
          animate={
            prefersReducedMotion
              ? undefined
              : { scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] }
          }
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full blur-2xl"
          style={{ background: "color-mix(in srgb, var(--primary) 35%, transparent)" }}
        />

        {!recruiterPreview && (
          <div className="absolute right-3 top-3 z-10">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="xs"
                  variant="secondary"
                  className="h-9 sm:h-8 rounded-xl gap-1.5 bg-surface/85 backdrop-blur-sm border-border"
                >
                  <Palette className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Change cover</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>Cover presets</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {COVER_PRESETS.map((preset) => (
                  <DropdownMenuItem
                    key={preset.id}
                    onSelect={() => {
                      haptic("tap");
                      onChangeCover(preset.id);
                    }}
                    className="justify-between"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-4 w-6 rounded border border-border"
                        style={{ background: preset.gradient }}
                      />
                      <span>{preset.label}</span>
                    </span>
                    {ext.coverPreset === preset.id && (
                      <Check2 className="h-3.5 w-3.5 text-primary" />
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* HERO BODY */}
      <div className="px-4 pb-6 sm:px-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          {/* Left: Overlapping 112px Avatar + Identity */}
          <div className="flex flex-col items-center text-center sm:flex-row sm:items-end sm:text-left gap-4">
            {/* 112px Avatar with Level Gradient Ring */}
            <div className="relative -mt-14 shrink-0">
              <div
                className="flex h-28 w-28 items-center justify-center rounded-full p-[3.5px] shadow-md"
                style={{
                  background:
                    "conic-gradient(from 130deg, var(--primary), var(--accent), var(--success), var(--primary))",
                }}
              >
                <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-surface">
                  {ext.avatarDataUrl ? (
                    <img
                      src={ext.avatarDataUrl}
                      alt={name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="font-display text-3xl font-extrabold text-primary">
                      {initials}
                    </span>
                  )}
                </div>
              </div>

              {/* Level Badge */}
              <span
                title={`Level ${level}`}
                className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full border border-surface bg-primary px-2.5 py-0.5 text-[10px] font-extrabold text-primary-foreground shadow-xs"
              >
                LVL {level}
              </span>

              {!recruiterPreview && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={onOpenAvatarCrop}
                      aria-label="Upload and crop profile photo"
                      className="absolute right-0 bottom-1 flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-border bg-surface text-text shadow-md transition-colors hover:bg-surface-2 hover:text-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <CameraFill className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Upload &amp; crop photo</TooltipContent>
                </Tooltip>
              )}
            </div>

            {/* Name, Headline, Location, Target Role */}
            <div className="min-w-0 flex-1 pt-1 sm:pt-3">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h1 className="font-display text-2xl font-extrabold tracking-tight text-text">
                  {name}
                </h1>
                {ext.openToOpportunities && (
                  <button
                    type="button"
                    disabled={recruiterPreview}
                    onClick={() => {
                      if (!recruiterPreview) {
                        haptic("tap");
                        onToggleOpenToWork(!ext.openToOpportunities);
                      }
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border border-success/35 bg-success/12 px-2.5 py-1 text-[11px] font-bold text-success",
                      !recruiterPreview && "cursor-pointer hover:bg-success/18",
                    )}
                    title={
                      recruiterPreview
                        ? "Open to opportunities"
                        : "Visible to recruiters — click to toggle"
                    }
                  >
                    <span className="relative flex h-2 w-2">
                      {!prefersReducedMotion && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
                      )}
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
                    </span>
                    <span>Open to opportunities</span>
                  </button>
                )}
                {!ext.openToOpportunities && !recruiterPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      haptic("tap");
                      onToggleOpenToWork(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-text-muted hover:text-text cursor-pointer"
                  >
                    <span className="h-2 w-2 rounded-full bg-text-muted/50" />
                    <span>Not looking</span>
                  </button>
                )}
              </div>

              <p className="mt-1 text-sm font-medium text-text">
                {ext.headline || (
                  <button
                    type="button"
                    onClick={() => onOpenEdit("basics")}
                    className="text-text-muted hover:text-primary underline cursor-pointer"
                  >
                    Add a career headline
                  </button>
                )}
              </p>

              <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-text-muted">
                {ext.targetRole && (
                  <span className="inline-flex items-center gap-1">
                    <BriefcaseFill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    Target: <strong className="font-semibold text-text">{ext.targetRole}</strong>
                  </span>
                )}
                {ext.location && (
                  <span className="inline-flex items-center gap-1">
                    <GeoAlt className="h-3.5 w-3.5" aria-hidden="true" />
                    {ext.location}
                  </span>
                )}
                <Badge variant="subtle" size="sm">
                  {focusDomain}
                </Badge>
                <Badge variant="secondary" size="sm">
                  {proficiency}
                </Badge>
              </div>
            </div>
          </div>

          {/* Right: Action Buttons (Scrollable row on mobile, wrapped on desktop) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:overflow-visible sm:flex-wrap sm:justify-start lg:justify-end no-scrollbar">
            {!recruiterPreview && (
              <Button
                variant="outline"
                onClick={() => onOpenEdit("basics")}
                className="h-11 sm:h-10 shrink-0 rounded-xl gap-1.5"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit profile</span>
              </Button>
            )}

            <Button
              variant="outline"
              onClick={onOpenShare}
              className="h-11 sm:h-10 shrink-0 rounded-xl gap-1.5"
            >
              <Share className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Share profile</span>
            </Button>

            <Button
              variant="outline"
              onClick={onDownloadResume}
              className="h-11 sm:h-10 shrink-0 rounded-xl gap-1.5"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download resume</span>
            </Button>

            <Button
              variant={recruiterPreview ? "default" : "secondary"}
              onClick={onToggleRecruiterPreview}
              className="h-11 sm:h-10 shrink-0 rounded-xl gap-1.5"
            >
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{recruiterPreview ? "Exit recruiter view" : "Preview as recruiter"}</span>
            </Button>
          </div>
        </div>

        {/* BIO (2 lines, expandable) */}
        <div className="mt-4 max-w-3xl">
          {bioText ? (
            <div>
              <p
                className={cn(
                  "text-sm leading-relaxed text-text-muted",
                  !bioExpanded && "line-clamp-2",
                )}
              >
                {bioText}
              </p>
              {bioText.length > 120 && (
                <button
                  type="button"
                  onClick={() => setBioExpanded((e) => !e)}
                  className="mt-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  {bioExpanded ? "Show less" : "Show more"}
                </button>
              )}
            </div>
          ) : (
            !recruiterPreview && (
              <button
                type="button"
                onClick={() => onOpenEdit("basics")}
                className="text-xs font-medium text-text-muted hover:text-primary underline cursor-pointer"
              >
                + Add a short bio introducing your background and career goals
              </button>
            )
          )}
        </div>

        {/* LINKS ROW (Github, Linkedin, Globe, Contact — never raw email!) */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-4">
          {sanitizeHttpsUrl(ext.links.github) ? (
            <a
              href={sanitizeHttpsUrl(ext.links.github)!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-xl border border-border bg-surface-2/70 px-3 text-xs font-semibold text-text hover:border-primary/40 hover:text-primary transition-colors"
            >
              <Github className="h-3.5 w-3.5" aria-hidden="true" />
              <span>GitHub</span>
            </a>
          ) : (
            !recruiterPreview && (
              <button
                type="button"
                onClick={() => onOpenEdit("links")}
                className="inline-flex h-10 sm:h-9 items-center gap-1 rounded-xl border border-dashed border-border px-3 text-xs font-medium text-text-muted hover:border-primary/50 hover:text-primary cursor-pointer"
              >
                <PlusLg className="h-3 w-3" aria-hidden="true" />
                <span>Add GitHub</span>
              </button>
            )
          )}

          {sanitizeHttpsUrl(ext.links.linkedin) ? (
            <a
              href={sanitizeHttpsUrl(ext.links.linkedin)!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-xl border border-border bg-surface-2/70 px-3 text-xs font-semibold text-text hover:border-primary/40 hover:text-primary transition-colors"
            >
              <Linkedin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>LinkedIn</span>
            </a>
          ) : (
            !recruiterPreview && (
              <button
                type="button"
                onClick={() => onOpenEdit("links")}
                className="inline-flex h-10 sm:h-9 items-center gap-1 rounded-xl border border-dashed border-border px-3 text-xs font-medium text-text-muted hover:border-primary/50 hover:text-primary cursor-pointer"
              >
                <PlusLg className="h-3 w-3" aria-hidden="true" />
                <span>Add LinkedIn</span>
              </button>
            )
          )}

          {sanitizeHttpsUrl(ext.links.website) ? (
            <a
              href={sanitizeHttpsUrl(ext.links.website)!}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-xl border border-border bg-surface-2/70 px-3 text-xs font-semibold text-text hover:border-primary/40 hover:text-primary transition-colors"
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Website</span>
            </a>
          ) : (
            !recruiterPreview && (
              <button
                type="button"
                onClick={() => onOpenEdit("links")}
                className="inline-flex h-10 sm:h-9 items-center gap-1 rounded-xl border border-dashed border-border px-3 text-xs font-medium text-text-muted hover:border-primary/50 hover:text-primary cursor-pointer"
              >
                <PlusLg className="h-3 w-3" aria-hidden="true" />
                <span>Add Website</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={onContactClick}
            className="inline-flex h-10 sm:h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-text hover:border-primary/40 hover:text-primary cursor-pointer transition-colors"
          >
            <Envelope className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Contact</span>
          </button>
        </div>
      </div>
    </section>
  );
}
