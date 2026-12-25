import React, { useEffect, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { motion } from "framer-motion";
import {
  Bookmark,
  BookmarkFill,
  BoxArrowUpRight,
  CalendarPlus,
  CheckCircleFill,
  ChevronRight,
  Clock,
  JournalText,
  PatchCheckFill,
  Share,
  ShieldCheck,
  XLg,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { triggerConfetti } from "@/components/motion";
import { ResourceTypeIcon } from "./ResourceCard";
import {
  EnrichedResource,
  KIND_META,
  ResourceProgressState,
  getDisplaySource,
  getFaviconUrl,
} from "./ResourceTypes";

export interface ResourceDetailDrawerProps {
  resource: EnrichedResource | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isSaved: boolean;
  progress: ResourceProgressState;
  note: string;
  relatedResources: EnrichedResource[];
  onSaveNote: (resourceId: string, note: string) => void;
  onOpenExternal: (resource: EnrichedResource) => void;
  onToggleSave: (resource: EnrichedResource) => void;
  onAddToPlan: (resource: EnrichedResource) => void;
  onShare: (resource: EnrichedResource) => void;
  onMarkCompleted: (resource: EnrichedResource) => void;
  onSelectRelated: (resource: EnrichedResource) => void;
}

export function ResourceDetailDrawer({
  resource,
  open,
  onOpenChange,
  isSaved,
  progress,
  note,
  relatedResources,
  onSaveNote,
  onOpenExternal,
  onToggleSave,
  onAddToPlan,
  onShare,
  onMarkCompleted,
  onSelectRelated,
}: ResourceDetailDrawerProps) {
  const isMobile = useIsMobile();
  const { prefersReducedMotion, haptic } = usePreferences();
  const [draftNote, setDraftNote] = useState(note);
  const [justCompleted, setJustCompleted] = useState(false);

  useEffect(() => {
    setDraftNote(note);
    setJustCompleted(false);
  }, [resource?.id, note]);

  if (!resource) return null;

  const kindMeta = KIND_META[resource.kind];
  const favicon = getFaviconUrl(resource.url);
  const isLinkVerified = Boolean(resource.url?.startsWith("https://") || resource.fileContent);

  const handleComplete = () => {
    haptic("celebrate");
    setJustCompleted(true);
    triggerConfetti({ reducedMotion: prefersReducedMotion, particleCount: 55 });
    onMarkCompleted(resource);
  };

  const body = (
    <div className="flex flex-col gap-5 pb-6">
      {/* Breadcrumb + Progress Status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs text-text-muted">
          <span>Resource Hub</span>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <span>{resource.subject}</span>
          <ChevronRight className="h-3 w-3" aria-hidden="true" />
          <span className="font-semibold text-text">{resource.level}</span>
        </div>

        <Badge
          variant={
            progress === "completed"
              ? "success"
              : progress === "in-progress"
                ? "subtle"
                : "secondary"
          }
          size="sm"
        >
          {progress === "completed"
            ? "Completed"
            : progress === "in-progress"
              ? "In progress"
              : "Not started"}
        </Badge>
      </div>

      {/* Hero Header Card */}
      <div
        className="rounded-2xl border border-border p-4"
        style={{
          background: `linear-gradient(135deg, color-mix(in srgb, ${kindMeta.accentVar} 14%, var(--surface)), var(--surface))`,
        }}
      >
        <div className="flex items-start gap-3">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border bg-surface shadow-xs"
            style={{
              borderColor: `color-mix(in srgb, ${kindMeta.accentVar} 35%, var(--border))`,
              color: kindMeta.accentVar,
            }}
          >
            <ResourceTypeIcon kind={resource.kind} className="h-6 w-6" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
              {favicon && (
                <img src={favicon} alt="" className="h-4 w-4 rounded-xs" />
              )}
              <span className="font-semibold text-text">
                {getDisplaySource(resource, resource.domainHost)}
              </span>
              {isLinkVerified && (
                <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/12 px-2 py-0.5 text-[10px] font-bold text-success">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  {resource.fileContent ? "File attached" : "Link verified"}
                </span>
              )}
            </div>

            <h3 className="mt-1.5 font-display text-lg font-bold leading-snug text-text">
              {resource.title}
            </h3>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-text-muted">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {resource.estimatedMinutes} min
              </span>
              <span>•</span>
              <span>{kindMeta.label}</span>
              <span>•</span>
              <span>{resource.isFree ? "Free" : "Paid"}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Action Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          magnetic
          onClick={() => onOpenExternal(resource)}
          className="flex-1 min-w-[140px] rounded-xl gap-2"
        >
          <span>Open resource</span>
          <BoxArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Button>

        <Button
          variant={progress === "completed" ? "success" : "secondary"}
          onClick={handleComplete}
          disabled={progress === "completed"}
          className="rounded-xl gap-1.5"
        >
          <motion.span
            animate={justCompleted && !prefersReducedMotion ? { scale: [1, 1.3, 1] } : undefined}
            transition={SPRING_TOKENS.bouncy}
            className="inline-flex"
          >
            <CheckCircleFill className="h-4 w-4" aria-hidden="true" />
          </motion.span>
          <span>{progress === "completed" ? "Completed (+15 XP)" : "Mark completed"}</span>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onToggleSave(resource)}
          className="rounded-xl gap-1.5"
        >
          {isSaved ? <BookmarkFill className="h-3.5 w-3.5 text-primary" /> : <Bookmark className="h-3.5 w-3.5" />}
          <span>{isSaved ? "Saved" : "Save"}</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onAddToPlan(resource)}
          className="rounded-xl gap-1.5"
        >
          <CalendarPlus className="h-3.5 w-3.5" />
          <span>Add to plan</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onShare(resource)}
          className="rounded-xl gap-1.5"
        >
          <Share className="h-3.5 w-3.5" />
          <span>Share</span>
        </Button>
      </div>

      {/* Full Description */}
      <section className="space-y-1.5">
        <h4 className="font-display text-sm font-bold text-text">Overview</h4>
        <p className="text-sm leading-relaxed text-text-muted">
          {resource.description ||
            `Curated ${resource.level.toLowerCase()} ${resource.subject} ${kindMeta.label.toLowerCase()} designed to build practical fluency and interview readiness.`}
        </p>
      </section>

      {/* What You Will Learn */}
      <section className="rounded-2xl border border-border bg-surface-2/50 p-4 space-y-2.5">
        <h4 className="font-display text-sm font-bold text-text flex items-center gap-1.5">
          <PatchCheckFill className="h-4 w-4 text-primary" aria-hidden="true" />
          What you will learn
        </h4>
        <ul className="space-y-1.5 text-xs text-text-muted">
          {resource.whatYouWillLearn.map((bullet, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span className="leading-relaxed">{bullet}</span>
            </li>
          ))}
        </ul>
        <div className="pt-2 border-t border-border/70 text-xs">
          <span className="font-semibold text-text">Prerequisites: </span>
          <span className="text-text-muted">{resource.prerequisites}</span>
        </div>
      </section>

      {/* Tags */}
      {resource.tags && resource.tags.length > 0 && (
        <section className="space-y-2">
          <h4 className="font-display text-xs font-bold uppercase tracking-wider text-text-muted">
            Topics &amp; Tags
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {resource.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-text"
              >
                #{tag}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Private Notes */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor={`resource-notes-${resource.id}`}
            className="font-display text-sm font-bold text-text flex items-center gap-1.5"
          >
            <JournalText className="h-4 w-4 text-primary" aria-hidden="true" />
            Private Study Notes
          </label>
          <span className="text-[11px] text-text-muted">Saved locally</span>
        </div>
        <textarea
          id={`resource-notes-${resource.id}`}
          rows={3}
          value={draftNote}
          onChange={(e) => {
            setDraftNote(e.target.value);
            onSaveNote(resource.id, e.target.value);
          }}
          placeholder="Jot down key takeaways, code snippets, or follow-up questions..."
          className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-text placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </section>

      {/* Related Resources Carousel */}
      {relatedResources.length > 0 && (
        <section className="space-y-2.5">
          <h4 className="font-display text-sm font-bold text-text">Related resources</h4>
          <div className="flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
            {relatedResources.map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => onSelectRelated(rel)}
                className="w-56 shrink-0 snap-start rounded-xl border border-border bg-surface p-3 text-left transition-colors hover:border-primary/40 hover:bg-surface-2/60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                  {rel.subject} · {rel.kind}
                </span>
                <p className="mt-1 font-display text-xs font-bold text-text line-clamp-2">
                  {rel.title}
                </p>
                <p className="mt-1 text-[11px] text-text-muted truncate">
                  {rel.estimatedMinutes} min · {rel.level}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[90vh]">
          <DrawerHeader className="sr-only">
            <DrawerTitle>{resource.title}</DrawerTitle>
            <DrawerDescription>Resource details and study notes</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-4 pt-2">{body}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-border bg-surface text-text shadow-2xl data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right duration-200"
        >
          <DialogPrimitive.Title className="sr-only">{resource.title}</DialogPrimitive.Title>
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <span className="font-display text-sm font-bold text-text">Resource Details</span>
            <DialogPrimitive.Close
              aria-label="Close details"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:bg-surface-2 hover:text-text cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <XLg className="h-4 w-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-5">{body}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
