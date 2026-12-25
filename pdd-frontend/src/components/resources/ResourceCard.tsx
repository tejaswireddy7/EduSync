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

function LevelBars({ level }: { level: string }) {
  const filled = level === "Advanced" ? 3 : level === "Intermediate" ? 2 : 1;
  return (
    <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
      {[1, 2, 3].map((bar) => (
        <span
          key={bar}
          className={cn(
            "w-[3px] rounded-xs transition-colors",
            bar === 1 ? "h-1.5" : bar === 2 ? "h-2" : "h-3",
            bar <= filled ? "bg-primary" : "bg-border",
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

  const bindSwipe = useDrag(
    ({ active, movement: [mx], velocity: [vx], direction: [dx], event }) => {
      // Only handle touch / coarse pointer swipes so desktop drag-to-collection works cleanly
      const pointerType = (event as PointerEvent | undefined)?.pointerType;
      if (pointerType && pointerType === "mouse") return;

      if (active) {
        setIsDraggingSwipe(true);
        // Rubber-band clamp
        const clamped = Math.max(-120, Math.min(120, mx * 0.85));
        setSwipeX(clamped);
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

  const renderMenuItems = (isContext: boolean) => {
    const Item = isContext ? ContextMenuItem : DropdownMenuItem;
    const Sep = isContext ? ContextMenuSeparator : DropdownMenuSeparator;
    const Sub = isContext ? ContextMenuSub : DropdownMenuSub;
    const SubTrigger = isContext ? ContextMenuSubTrigger : DropdownMenuSubTrigger;
    const SubContent = isContext ? ContextMenuSubContent : DropdownMenuSubContent;

    return (
      <>
        <Item onSelect={() => onToggleSave(resource)}>
          {isSaved ? <BookmarkFill className="h-3.5 w-3.5 text-primary" /> : <Bookmark className="h-3.5 w-3.5" />}
          <span>{isSaved ? "Remove from Saved" : "Save resource"}</span>
        </Item>
        <Item onSelect={() => onAddToPlan(resource)}>
          <CalendarPlus className="h-3.5 w-3.5" />
          <span>Add to my plan</span>
        </Item>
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
          <span className="text-danger">Report resource</span>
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

  const statusRibbons: Array<{ label: string; className: string }> = [];
  if (resource.isPendingReview) {
    statusRibbons.push({
      label: "Pending review",
      className: "border-warning/35 bg-warning/15 text-warning",
    });
  } else if (resource.isNew) {
    statusRibbons.push({
      label: "New",
      className: "border-accent/35 bg-accent/15 text-accent",
    });
  }
  if (isSaved) {
    statusRibbons.push({
      label: "Saved",
      className: "border-primary/30 bg-primary/12 text-primary",
    });
  } else if (isOpened && progress !== "completed") {
    statusRibbons.push({
      label: "Opened",
      className: "border-border bg-surface-2 text-text-muted",
    });
  }

  const progressWidth = progress === "completed" ? 100 : progress === "in-progress" ? 50 : 0;

  const swipeRevealOpacity = Math.min(1, Math.abs(swipeX) / 60);

  const cardSurface = (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Mobile Swipe Reveal Layer */}
      {swipeX !== 0 && (
        <div
          aria-hidden="true"
          style={{ opacity: swipeRevealOpacity }}
          className={cn(
            "absolute inset-0 flex items-center justify-between px-5 rounded-2xl",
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

      <div {...(bindSwipe() as any)} className="touch-pan-y">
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
            ["--card-accent" as any]: accentColor,
          }}
          whileHover={
            prefersReducedMotion
              ? undefined
              : {
                  y: -2,
                  boxShadow:
                    "0 12px 26px -10px color-mix(in srgb, var(--card-accent) 28%, transparent), 0 4px 10px -4px rgb(0 0 0 / 0.08)",
                }
          }
          whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
          transition={SPRING_TOKENS.snappy}
          onClick={() => onInspect(resource)}
          className={cn(
            "group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface text-text shadow-sm transition-colors hover:border-primary/45 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            variant === "list" && "md:flex-row md:items-stretch",
            variant === "compact" && "p-3.5",
          )}
        >
          {/* TOP COVER STRIP / GRADIENT (Grid & List) */}
          {variant !== "compact" && (
            <div
              className={cn(
                "relative flex items-center justify-between overflow-hidden px-4 py-3.5",
                variant === "list" ? "md:w-44 md:shrink-0 md:flex-col md:items-start md:justify-between md:py-4" : "",
              )}
              style={{
                background: `linear-gradient(135deg, color-mix(in srgb, ${accentColor} 18%, var(--surface-2)), color-mix(in srgb, ${accentColor} 7%, var(--surface)))`,
                borderBottom: variant === "grid" ? "1px solid var(--border)" : undefined,
              }}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-xl border bg-surface/90 shadow-xs"
                  style={{
                    borderColor: `color-mix(in srgb, ${accentColor} 32%, var(--border))`,
                    color: accentColor,
                  }}
                >
                  <ResourceTypeIcon kind={resource.kind} className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold tracking-wide uppercase" style={{ color: accentColor }}>
                  {kindMeta.label}
                </span>
              </div>

              {/* Real status ribbons */}
              <div className="flex flex-wrap items-center gap-1.5">
                {progress === "completed" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-success/35 bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                    <CheckCircleFill className="h-3 w-3" aria-hidden="true" />
                    Completed
                  </span>
                )}
                {statusRibbons.slice(0, 2).map((rib) => (
                  <span
                    key={rib.label}
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                      rib.className,
                    )}
                  >
                    {rib.label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* BODY + FOOTER */}
          <div className={cn("flex flex-1 flex-col justify-between", variant !== "compact" && "p-4")}>
            <div>
              {/* Source + Favicon + Quick Compact Status */}
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <SourceFavicon url={resource.url} kind={resource.kind} />
                  <span className="truncate text-xs font-medium text-text-muted">
                    {resource.author || resource.domainHost || "EduSync Library"}
                  </span>
                </div>

                {variant === "compact" && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {progress === "completed" && (
                      <CheckCircleFill className="h-3.5 w-3.5 text-success" aria-label="Completed" />
                    )}
                    {statusRibbons[0] && (
                      <span
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] font-bold",
                          statusRibbons[0].className,
                        )}
                      >
                        {statusRibbons[0].label}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Title */}
              <h3
                className={cn(
                  "font-display font-bold text-text leading-snug group-hover:text-primary transition-colors",
                  variant === "compact" ? "text-sm line-clamp-1" : "text-[15px] line-clamp-2",
                )}
              >
                {resource.title}
              </h3>

              {/* Description (with subtle hover full-preview expand on Grid/List) */}
              {variant !== "compact" && resource.description && (
                <p className="mt-1.5 text-xs leading-relaxed text-text-muted line-clamp-2 group-hover:line-clamp-4 transition-all">
                  {resource.description}
                </p>
              )}

              {/* Metadata chips */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {resource.subject}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text">
                  <LevelBars level={resource.level} />
                  {resource.level}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-text-muted">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {resource.estimatedMinutes} min
                </span>
                {resource.isFree && (
                  <span className="rounded-full border border-success/25 bg-success/10 px-2 py-0.5 text-[11px] font-semibold text-success">
                    Free
                  </span>
                )}
              </div>
            </div>

            {/* FOOTER ACTIONS */}
            <div
              className={cn(
                "mt-4 flex items-center justify-between gap-2 border-t border-border/70 pt-3",
                variant === "compact" && "mt-2.5 pt-2.5",
              )}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-1">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <motion.button
                      type="button"
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.85 }}
                      animate={isSaved && !prefersReducedMotion ? { scale: [1, 1.22, 1] } : undefined}
                      transition={SPRING_TOKENS.bouncy}
                      onClick={() => onToggleSave(resource)}
                      aria-label={isSaved ? "Remove bookmark (s)" : "Bookmark resource (s)"}
                      aria-pressed={isSaved}
                      className={cn(
                        "flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isSaved
                          ? "border-primary/30 bg-primary/12 text-primary"
                          : "border-transparent text-text-muted hover:bg-surface-2 hover:text-text",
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

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onAddToPlan(resource)}
                      aria-label="Add to Today plan"
                      className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-2 hover:text-text cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Add to my plan</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onShare(resource)}
                      aria-label="Share resource"
                      className="hidden sm:flex h-9 w-9 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-2 hover:text-text cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Share className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>Share</TooltipContent>
                </Tooltip>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="More resource actions"
                      className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-2 hover:text-text cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <ThreeDotsVertical className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">{renderMenuItems(false)}</DropdownMenuContent>
                </DropdownMenu>
              </div>

              <Button
                size="sm"
                onClick={() => onOpenExternal(resource)}
                className="h-10 sm:h-8 rounded-xl px-3 gap-1.5"
              >
                <span>Open</span>
                <BoxArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>

          {/* Thin progress indicator */}
          {progressWidth > 0 && (
            <div
              aria-label={`Progress: ${progress}`}
              className="h-1 w-full bg-surface-2 overflow-hidden"
            >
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
      <ContextMenuContent>{renderMenuItems(true)}</ContextMenuContent>
    </ContextMenu>
  );
}

export function ResourceCardSkeleton({ variant = "grid" }: { variant?: ResourceViewMode }) {
  if (variant === "compact") {
    return (
      <div className="rounded-2xl border border-border bg-surface p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-12 rounded-full" />
        </div>
        <Skeleton className="h-4 w-3/4" />
        <div className="flex gap-1.5">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-border/60">
          <Skeleton className="h-8 w-24 rounded-lg" />
          <Skeleton className="h-8 w-16 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-surface shadow-sm",
        variant === "list" && "flex flex-col md:flex-row",
      )}
    >
      <Skeleton
        className={cn(
          "rounded-none",
          variant === "list" ? "h-24 md:h-auto md:w-44 shrink-0" : "h-16 w-full",
        )}
      />
      <div className="flex-1 p-4 space-y-3">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-3.5 w-full" />
        <div className="flex gap-1.5 pt-1">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <div className="flex items-center justify-between pt-3 border-t border-border/60">
          <div className="flex gap-1.5">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="h-8 w-8 rounded-lg" />
          </div>
          <Skeleton className="h-8 w-20 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
