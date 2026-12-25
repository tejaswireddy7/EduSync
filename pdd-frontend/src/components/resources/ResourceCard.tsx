import React, { useState } from "react";
import { motion } from "framer-motion";
import { useDrag } from "@use-gesture/react";
import {
  BookHalf,
  Bookmark,
  BookmarkFill,
  BoxArrowUpRight,
  CalendarPlus,
  CheckCircleFill,
  Clock,
  FileEarmarkPdf,
  FolderPlus,
  Github,
  Journal,
  Joystick,
  Link45deg,
  PlayCircle,
  Share,
  Signpost2,
  ThreeDotsVertical,
  Trash,
  XLg,
} from "react-bootstrap-icons";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  EnrichedResource,
  KIND_META,
  ResourceCollection,
  ResourceKind,
  ResourceProgressState,
  ResourceViewMode,
  getDisplaySource,
  getFaviconUrl,
} from "./ResourceTypes";

export function ResourceTypeIcon({
  kind,
  className,
}: {
  kind: ResourceKind;
  className?: string;
}) {
  switch (kind) {
    case "Docs":
      return <BookHalf className={className} aria-hidden="true" />;
    case "Course":
      return <PlayCircle className={className} aria-hidden="true" />;
    case "Interactive":
      return <Joystick className={className} aria-hidden="true" />;
    case "Roadmap":
      return <Signpost2 className={className} aria-hidden="true" />;
    case "Repo":
      return <Github className={className} aria-hidden="true" />;
    case "Book":
      return <Journal className={className} aria-hidden="true" />;
    case "PDF":
      return <FileEarmarkPdf className={className} aria-hidden="true" />;
    default:
      return <BookHalf className={className} aria-hidden="true" />;
  }
}

function LevelDots({ level }: { level: string }) {
  const filled = level === "Advanced" ? 3 : level === "Intermediate" ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[1, 2, 3].map((dot) => (
        <span
          key={dot}
          className={cn(
            "h-2 w-2 rounded-full transition-colors",
            dot <= filled ? "bg-primary" : "border border-border bg-transparent",
          )}
        />
      ))}
    </span>
  );
}

function SourceFavicon({ url, kind }: { url?: string; kind: ResourceKind }) {
  const [failed, setFailed] = useState(false);
  const favicon = getFaviconUrl(url);
  if (!favicon || failed) {
    return (
      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-surface-2 text-text-muted">
        <ResourceTypeIcon kind={kind} className="h-2.5 w-2.5" />
      </span>
    );
  }
  return (
    <img
      src={favicon}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-4 w-4 shrink-0 rounded-xs object-contain"
    />
  );
}

export interface ResourceCardProps {
  resource: EnrichedResource;
  variant?: ResourceViewMode;
  isSaved: boolean;
  isOpened: boolean;
  progress: ResourceProgressState;
  collections: ResourceCollection[];
  canDelete?: boolean;
  onInspect: (resource: EnrichedResource) => void;
  onOpenExternal: (resource: EnrichedResource) => void;
  onToggleSave: (resource: EnrichedResource) => void;
  onDismiss: (resource: EnrichedResource) => void;
  onShare: (resource: EnrichedResource) => void;
  onCopyLink: (resource: EnrichedResource) => void;
  onAddToPlan: (resource: EnrichedResource) => void;
  onAddToCollection: (resource: EnrichedResource, collectionId: string) => void;
  onReport: (resource: EnrichedResource) => void;
  onDelete?: (resource: EnrichedResource) => void;
  onKeyNavigate?: (e: React.KeyboardEvent, resource: EnrichedResource) => void;
}

export function ResourceCard({
  resource,
  variant = "grid",
  isSaved,
  isOpened,
  progress,
  collections,
  canDelete = false,
  onInspect,
  onOpenExternal,
  onToggleSave,
  onDismiss,
  onShare,
  onCopyLink,
  onAddToPlan,
  onAddToCollection,
  onReport,
  onDelete,
  onKeyNavigate,
}: ResourceCardProps) {
  const { prefersReducedMotion, haptic } = usePreferences();
  const [swipeX, setSwipeX] = useState(0);
  const [isDraggingSwipe, setIsDraggingSwipe] = useState(false);

  const kindMeta = KIND_META[resource.kind];
  const accentColor = kindMeta.accentVar;
  const sourceLabel = getDisplaySource(resource, resource.domainHost);
  const descriptionText = resource.description?.trim() || "";

  const bindSwipe = useDrag(
    ({ active, movement: [mx], velocity: [vx], direction: [dx], event }) => {
      const pointerType = (event as PointerEvent | undefined)?.pointerType;
      if (pointerType && pointerType === "mouse") return;

      if (active) {
        setIsDraggingSwipe(true);
        setSwipeX(Math.max(-120, Math.min(120, mx * 0.85)));
      } else {
        setIsDraggingSwipe(false);
        const committedRight = mx > 72 || (vx > 0.45 && dx > 0 && mx > 28);
        const committedLeft = mx < -72 || (vx > 0.45 && dx < 0 && mx < -28);
        setSwipeX(0);
        if (committedRight) {
          haptic("success");
          onToggleSave(resource);
        } else if (committedLeft) {
          haptic("tap");
          onDismiss(resource);
        }
      }
    },
    {
      axis: "x",
      filterTaps: true,
      pointer: { touch: true },
    },
  );

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData("text/edusync-resource-id", resource.id);
    e.dataTransfer.effectAllowed = "copy";
  };

  const renderMoreMenuItems = (isContext: boolean) => {
    const Item = isContext ? ContextMenuItem : DropdownMenuItem;
    const Sep = isContext ? ContextMenuSeparator : DropdownMenuSeparator;
    const Sub = isContext ? ContextMenuSub : DropdownMenuSub;
    const SubTrigger = isContext ? ContextMenuSubTrigger : DropdownMenuSubTrigger;
    const SubContent = isContext ? ContextMenuSubContent : DropdownMenuSubContent;

    return (
      <>
        {isContext && (
          <>
            <Item onSelect={() => onToggleSave(resource)}>
              {isSaved ? (
                <BookmarkFill className="h-3.5 w-3.5 text-primary" />
              ) : (
                <Bookmark className="h-3.5 w-3.5" />
              )}
              <span>{isSaved ? "Remove from Saved" : "Save resource"}</span>
            </Item>
            <Item onSelect={() => onAddToPlan(resource)}>
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>Add to plan</span>
            </Item>
            <Sep />
          </>
        )}
        <Item onSelect={() => onShare(resource)}>
          <Share className="h-3.5 w-3.5" />
          <span>Share</span>
        </Item>
        <Item onSelect={() => onCopyLink(resource)}>
          <Link45deg className="h-3.5 w-3.5" />
          <span>Copy link</span>
        </Item>
        {collections.length > 0 && (
          <Sub>
            <SubTrigger>
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Add to collection</span>
            </SubTrigger>
            <SubContent>
              {collections.map((col) => (
                <Item key={col.id} onSelect={() => onAddToCollection(resource, col.id)}>
                  <span>{col.emoji}</span>
                  <span className="truncate">{col.name}</span>
                </Item>
              ))}
            </SubContent>
          </Sub>
        )}
        <Sep />
        <Item onSelect={() => onDismiss(resource)}>
          <XLg className="h-3.5 w-3.5 text-text-muted" />
          <span>Not interested</span>
        </Item>
        <Item onSelect={() => onReport(resource)}>
          <span className="text-danger">Report</span>
        </Item>
        {canDelete && onDelete && (
          <Item onSelect={() => onDelete(resource)} className="text-danger">
            <Trash className="h-3.5 w-3.5" />
            <span>Delete upload</span>
          </Item>
        )}
      </>
    );
  };

  const progressWidth = progress === "completed" ? 100 : progress === "in-progress" ? 50 : 0;
  const swipeRevealOpacity = Math.min(1, Math.abs(swipeX) / 60);

  const cardSurface = (
    <div className="relative h-full w-full min-w-0 overflow-hidden rounded-[20px]">
      {swipeX !== 0 && (
        <div
          aria-hidden="true"
          style={{ opacity: swipeRevealOpacity }}
          className={cn(
            "absolute inset-0 flex items-center justify-between px-5 rounded-[20px]",
            swipeX > 0 ? "bg-success text-success-foreground" : "bg-danger text-danger-foreground",
          )}
        >
          <span className="inline-flex items-center gap-2 text-xs font-bold">
            <BookmarkFill className="h-4 w-4" />
            {isSaved ? "Unsave" : "Save"}
          </span>
          <span className="inline-flex items-center gap-2 text-xs font-bold">
            Dismiss
            <XLg className="h-4 w-4" />
          </span>
        </div>
      )}

      <div {...(bindSwipe() as any)} className="h-full touch-pan-y">
        <motion.article
          data-resource-card="true"
          tabIndex={0}
          draggable
          onDragStart={handleDragStart as any}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onInspect(resource);
            } else if (e.key.toLowerCase() === "s") {
              e.preventDefault();
              onToggleSave(resource);
            } else {
              onKeyNavigate?.(e, resource);
            }
          }}
          style={{
            x: isDraggingSwipe ? swipeX : 0,
          }}
          whileHover={prefersReducedMotion ? undefined : { y: -2 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
          transition={SPRING_TOKENS.snappy}
          onClick={() => onInspect(resource)}
          className={cn(
            "group relative flex h-full w-full min-w-0 flex-col overflow-hidden rounded-[20px] border border-border bg-surface text-text shadow-sm transition-[border-color,box-shadow] duration-150 hover:border-accent hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          )}
        >
          {/* SLIM 56px TOP BAND */}
          <div
            className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border/80 px-4"
            style={{
              background: `linear-gradient(135deg, color-mix(in srgb, ${accentColor} 14%, var(--surface)), color-mix(in srgb, ${accentColor} 4%, var(--surface)))`,
            }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border bg-surface/90 shadow-xs"
                style={{
                  borderColor: `color-mix(in srgb, ${accentColor} 32%, var(--border))`,
                  color: accentColor,
                }}
              >
                <ResourceTypeIcon kind={resource.kind} className="h-[18px] w-[18px]" />
              </span>
              <span
                className="truncate text-xs font-bold uppercase tracking-wider"
                style={{ color: accentColor }}
              >
                {kindMeta.label}
              </span>
              {resource.isPendingReview && (
                <span className="shrink-0 rounded-full border border-warning/35 bg-warning/15 px-2 py-0.5 text-[10px] font-bold text-warning">
                  Pending
                </span>
              )}
              {!resource.isPendingReview && resource.isNew && (
                <span className="shrink-0 rounded-full border border-accent/35 bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">
                  New
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              {progress === "completed" && (
                <span
                  title="Completed"
                  className="inline-flex items-center gap-1 rounded-full border border-success/35 bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success"
                >
                  <CheckCircleFill className="h-3 w-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Done</span>
                </span>
              )}

              <Tooltip>
                <TooltipTrigger asChild>
                  <motion.button
                    type="button"
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.85 }}
                    animate={isSaved && !prefersReducedMotion ? { scale: [1, 1.2, 1] } : undefined}
                    transition={SPRING_TOKENS.bouncy}
                    onClick={() => onToggleSave(resource)}
                    aria-label={isSaved ? "Remove bookmark (s)" : "Bookmark resource (s)"}
                    aria-pressed={isSaved}
                    className={cn(
                      "flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSaved
                        ? "border-primary/35 bg-primary/15 text-primary"
                        : "border-transparent text-text-muted hover:bg-surface/80 hover:text-text",
                    )}
                  >
                    {isSaved ? (
                      <BookmarkFill className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Bookmark className="h-4 w-4" aria-hidden="true" />
                    )}
                  </motion.button>
                </TooltipTrigger>
                <TooltipContent>{isSaved ? "Saved (press s)" : "Save (press s)"}</TooltipContent>
              </Tooltip>
            </div>
          </div>

          {/* BODY (flex: 1, strict min-heights for aligned rows) */}
          <div className="flex flex-1 min-w-0 flex-col p-4">
            {/* Source Row + Single Topic Chip */}
            <div className="mb-2 flex items-center justify-between gap-2 min-w-0">
              <div className="flex min-w-0 items-center gap-2">
                <SourceFavicon url={resource.url} kind={resource.kind} />
                <span className="truncate text-xs font-medium text-text-muted">
                  {sourceLabel}
                </span>
                {isOpened && progress !== "completed" && (
                  <span className="shrink-0 text-[10px] font-semibold text-text-muted">
                    · Opened
                  </span>
                )}
              </div>
              <span className="shrink-0 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-text">
                {resource.subject}
              </span>
            </div>

            {/* Title (2 lines min-height, tooltip on hover, neutral unless hovered) */}
            <Tooltip>
              <TooltipTrigger asChild>
                <h3 className="min-h-[2.75rem] font-display text-[16px] font-semibold leading-[1.375rem] text-text line-clamp-2 group-hover:text-primary transition-colors">
                  {resource.title}
                </h3>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                {resource.title}
              </TooltipContent>
            </Tooltip>

            {/* Description (2 lines min-height, uniform across all cards) */}
            {variant !== "compact" && (
              <p
                className={cn(
                  "mt-1.5 min-h-[2.5rem] text-[13px] leading-[1.25rem] line-clamp-2",
                  descriptionText ? "text-text-muted" : "text-text-muted/70 italic",
                )}
              >
                {descriptionText || "No description yet"}
              </p>
            )}

            {/* Single-line Meta Row (3 dots + level, dot separator, clock + time; Paid only if !isFree) */}
            <div className="mt-3 flex items-center gap-2 whitespace-nowrap overflow-hidden text-xs text-text-muted">
              <span className="inline-flex items-center gap-1.5 font-medium text-text shrink-0">
                <LevelDots level={resource.level} />
                <span>{resource.level}</span>
              </span>
              <span aria-hidden="true">•</span>
              <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                <Clock className="h-3 w-3" aria-hidden="true" />
                <span>{resource.estimatedMinutes} min</span>
              </span>
              {!resource.isFree && (
                <>
                  <span aria-hidden="true">•</span>
                  <span className="shrink-0 rounded-full border border-warning/35 bg-warning/15 px-2 py-0.5 text-[10px] font-bold text-warning">
                    Paid
                  </span>
                </>
              )}
            </div>
          </div>

          {/* FOOTER (strictly 3 controls: Open [flex-1], Add to plan, More) */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-auto flex items-center gap-2 border-t border-border px-4 py-3 min-w-0"
          >
            <Button
              onClick={() => onOpenExternal(resource)}
              className="h-11 sm:h-10 flex-1 min-w-0 rounded-xl px-3.5 gap-1.5 whitespace-nowrap"
            >
              <span>Open</span>
              <BoxArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Button>

            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => onAddToPlan(resource)}
                  aria-label="Add to plan"
                  className="flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:bg-surface-2 hover:text-text cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent>Add to plan</TooltipContent>
            </Tooltip>

            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="More actions"
                      className="flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition-colors hover:bg-surface-2 hover:text-text cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ThreeDotsVertical className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>More actions</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="end">{renderMoreMenuItems(false)}</DropdownMenuContent>
            </DropdownMenu>
          </div>

          {progressWidth > 0 && (
            <div aria-label={`Progress: ${progress}`} className="h-1 w-full bg-surface-2">
              <div
                className={cn(
                  "h-full transition-all duration-300",
                  progress === "completed" ? "bg-success" : "bg-primary",
                )}
                style={{ width: `${progressWidth}%` }}
              />
            </div>
          )}
        </motion.article>
      </div>
    </div>
  );

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{cardSurface}</ContextMenuTrigger>
      <ContextMenuContent>{renderMoreMenuItems(true)}</ContextMenuContent>
    </ContextMenu>
  );
}

export function ResourceCardSkeleton({ variant = "grid" }: { variant?: ResourceViewMode }) {
  return (
    <div className="flex h-full w-full min-w-0 flex-col overflow-hidden rounded-[20px] border border-border bg-surface shadow-sm">
      <div className="flex h-14 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-9 rounded-xl" />
          <Skeleton className="h-3.5 w-16" />
        </div>
        <Skeleton className="h-9 w-9 rounded-xl" />
      </div>

      <div className="flex-1 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <Skeleton className="h-5 w-11/12" />
        <Skeleton className="h-5 w-2/3" />
        {variant !== "compact" && (
          <>
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-4/5" />
          </>
        )}
        <Skeleton className="h-3.5 w-36 mt-2" />
      </div>

      <div className="flex items-center gap-2 border-t border-border px-4 py-3">
        <Skeleton className="h-10 flex-1 rounded-xl" />
        <Skeleton className="h-10 w-10 rounded-xl" />
        <Skeleton className="h-10 w-10 rounded-xl" />
      </div>
    </div>
  );
}
