import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useDrag } from "@use-gesture/react";
import {
  ArrowCounterclockwise,
  Award,
  BookHalf,
  BookmarkFill,
  BriefcaseFill,
  ChevronLeft,
  ChevronRight,
  Clock,
  CodeSlash,
  CollectionFill,
  CpuFill,
  FolderPlus,
  Git,
  Grid,
  HouseDoor,
  Joystick,
  Layers,
  LightningChargeFill,
  ListUl,
  PaletteFill,
  PlusLg,
  Search,
  Signpost2,
  Sliders,
  Stars,
  ViewList,
  WifiOff,
  XLg,
} from "react-bootstrap-icons";
import { useDashboardStore } from "@/lib/store";
import { CuratedResource } from "@/lib/ai-resource-curator";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressRing } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { StaggerItem, StaggerList } from "@/components/motion";
import { ResourceCard, ResourceCardSkeleton, ResourceTypeIcon } from "./ResourceCard";
import { ResourceDetailDrawer } from "./ResourceDetailDrawer";
import { CollectionModal } from "./CollectionModal";
import { UploadPayload, UploadResourceModal } from "./UploadResourceModal";
import {
  EnrichedResource,
  ResourceBrowseTab,
  ResourceCollection,
  ResourceKind,
  ResourceProgressState,
  ResourceSortOption,
  ResourceViewMode,
  addResourceToTodayPlan,
  enrichResource,
  loadLibraryState,
  saveLibraryState,
} from "./ResourceTypes";

const ROTATING_PLACEHOLDERS = [
  "Try: React hooks",
  "Try: System design",
  "Try: Flexbox",
  "Try: PyTorch autograd",
  "Try: PostgreSQL indexes",
];

const QUICK_TOPICS: Array<{ label: string; query: string; icon: React.ReactNode }> = [
  { label: "React", query: "react", icon: <CodeSlash className="h-3.5 w-3.5" /> },
  { label: "CSS", query: "css", icon: <PaletteFill className="h-3.5 w-3.5" /> },
  { label: "JavaScript", query: "javascript", icon: <LightningChargeFill className="h-3.5 w-3.5" /> },
  { label: "Git", query: "git", icon: <Git className="h-3.5 w-3.5" /> },
  { label: "Interview Prep", query: "architecture", icon: <BriefcaseFill className="h-3.5 w-3.5" /> },
  { label: "AI/ML", query: "ai", icon: <CpuFill className="h-3.5 w-3.5" /> },
  { label: "System Design", query: "microservices", icon: <Layers className="h-3.5 w-3.5" /> },
];

const BROWSE_TABS: Array<{ id: ResourceBrowseTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "curated", label: "Curated" },
  { id: "community", label: "Community" },
  { id: "saved", label: "Saved" },
  { id: "recent", label: "Recently opened" },
];

const ALL_KINDS: ResourceKind[] = [
  "Docs",
  "Course",
  "Interactive",
  "Roadmap",
  "Repo",
  "Book",
  "PDF",
];
const ALL_TOPICS = ["Frontend", "Backend", "Mobile", "AI", "General"] as const;
const ALL_LEVELS = ["Beginner", "Intermediate", "Advanced"] as const;
const TIME_FILTERS = [
  { id: "all", label: "Any length" },
  { id: "short", label: "Under 20 min" },
  { id: "medium", label: "20–30 min" },
  { id: "long", label: "30+ min" },
] as const;

export interface ResourcesHubWebProps {
  rawResources: CuratedResource[];
  loading: boolean;
  activeUserId: string | null;
  availableCourses: string[];
  onPublishResource: (payload: UploadPayload) => Promise<void>;
  onDeleteResource: (id: string) => Promise<void>;
  onOpenExternalSideEffects: (r: CuratedResource) => void;
  videoUrl: string | null;
  videoTitle: string;
  onCloseVideo: () => void;
  viewingResource: CuratedResource | null;
  onCloseViewer: () => void;
}

export function ResourcesHubWeb({
  rawResources,
  loading,
  activeUserId,
  availableCourses,
  onPublishResource,
  onDeleteResource,
  onOpenExternalSideEffects,
  videoUrl,
  videoTitle,
  onCloseVideo,
  viewingResource,
  onCloseViewer,
}: ResourcesHubWebProps) {
  const store = useDashboardStore();
  const { prefersReducedMotion, haptic } = usePreferences();

  const focusDomain = store.surveyAnswers?.focusDomain || "Frontend";
  const userProficiency = store.surveyAnswers?.proficiency || "Beginner";

  const [libState, setLibState] = useState(() => loadLibraryState(activeUserId));
  useEffect(() => {
    setLibState(loadLibraryState(activeUserId));
  }, [activeUserId]);

  const updateLib = useCallback(
    (updater: (prev: ReturnType<typeof loadLibraryState>) => ReturnType<typeof loadLibraryState>) => {
      setLibState((prev) => {
        const next = updater(prev);
        saveLibraryState(activeUserId, next);
        return next;
      });
    },
    [activeUserId],
  );

  // Online/offline tracking
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Search & rotating placeholder
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % ROTATING_PLACEHOLDERS.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, []);

  // Global "/" shortcut focuses search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (e.key === "/" && !inInput && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Filters, tabs, sort, view
  const [activeTab, setActiveTab] = useState<ResourceBrowseTab>("all");
  const [selectedKinds, setSelectedKinds] = useState<ResourceKind[]>([]);
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [selectedLevels, setSelectedLevels] = useState<string[]>([]);
  const [timeFilter, setTimeFilter] = useState<(typeof TIME_FILTERS)[number]["id"]>("all");
  const [freeOnly, setFreeOnly] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<"all" | "curated" | "community">("all");
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<ResourceSortOption>("relevant");
  const [viewMode, setViewMode] = useState<ResourceViewMode>("grid");
  const [visibleCount, setVisibleCount] = useState(9);
  const [loadingMore, setLoadingMore] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [desktopFiltersVisible, setDesktopFiltersVisible] = useState(true);
  const [libraryFilter, setLibraryFilter] = useState<"saved" | "in-progress" | "completed">("saved");
  const [dragOverColId, setDragOverColId] = useState<string | null>(null);

  // Modals / Drawers
  const [detailResource, setDetailResource] = useState<EnrichedResource | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);

  const collectionsCarouselRef = useRef<HTMLDivElement | null>(null);

  const pendingSet = useMemo(() => new Set(libState.pendingIds), [libState.pendingIds]);
  const savedSet = useMemo(() => new Set(libState.savedIds), [libState.savedIds]);
  const dismissedSet = useMemo(() => new Set(libState.dismissedIds), [libState.dismissedIds]);
  const openedMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of libState.openedHistory) {
      if (!map.has(item.id)) map.set(item.id, item.openedAt);
    }
    return map;
  }, [libState.openedHistory]);

  const enrichedAll = useMemo(
    () =>
      rawResources
        .map((r) => enrichResource(r, { pendingIds: pendingSet, activeUserId }))
        .filter((r) => !dismissedSet.has(r.id)),
    [rawResources, pendingSet, activeUserId, dismissedSet],
  );

  // Curated collections computed from real resources + user custom collections
  const curatedCollections = useMemo<ResourceCollection[]>(() => {
    return [
      {
        id: "col_frontend",
        name: "Frontend Foundations",
        emoji: "🎨",
        colorToken: "primary",
        isPublic: true,
        resourceIds: enrichedAll
          .filter((r) => r.subject.toLowerCase() === "frontend")
          .map((r) => r.id),
      },
      {
        id: "col_backend",
        name: "Backend & Databases",
        emoji: "⚙️",
        colorToken: "accent",
        isPublic: true,
        resourceIds: enrichedAll
          .filter((r) => r.subject.toLowerCase() === "backend")
          .map((r) => r.id),
      },
      {
        id: "col_ai",
        name: "AI & ML Core",
        emoji: "🧠",
        colorToken: "success",
        isPublic: true,
        resourceIds: enrichedAll
          .filter((r) => r.subject.toLowerCase() === "ai")
          .map((r) => r.id),
      },
      {
        id: "col_mobile",
        name: "Mobile Engineering",
        emoji: "📱",
        colorToken: "warning",
        isPublic: true,
        resourceIds: enrichedAll
          .filter((r) => r.subject.toLowerCase() === "mobile")
          .map((r) => r.id),
      },
    ];
  }, [enrichedAll]);

  const allCollections = useMemo(
    () => [...libState.customCollections, ...curatedCollections],
    [libState.customCollections, curatedCollections],
  );

  // Featured "Start Here" path (3-4 real resources)
  const startHerePath = useMemo(() => {
    const matching = enrichedAll.filter(
      (r) => r.subject.toLowerCase() === focusDomain.toLowerCase(),
    );
    const pool = matching.length >= 3 ? matching : enrichedAll;
    return pool.slice(0, 4);
  }, [enrichedAll, focusDomain]);

  // Live search suggestions
  const searchSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchingTopics = ALL_TOPICS.filter((t) =>
      q ? t.toLowerCase().includes(q) : true,
    ).slice(0, 3);
    const matchingResources = q
      ? enrichedAll
          .filter((r) =>
            `${r.title} ${r.subject} ${(r.tags || []).join(" ")}`.toLowerCase().includes(q),
          )
          .slice(0, 4)
      : [];
    return {
      recent: libState.recentSearches.slice(0, 4),
      topics: matchingTopics,
      resources: matchingResources,
    };
  }, [query, enrichedAll, libState.recentSearches]);

  // Accordion live counts
  const filterCounts = useMemo(() => {
    const byKind: Record<string, number> = {};
    const byTopic: Record<string, number> = {};
    const byLevel: Record<string, number> = {};
    for (const r of enrichedAll) {
      byKind[r.kind] = (byKind[r.kind] || 0) + 1;
      byTopic[r.subject] = (byTopic[r.subject] || 0) + 1;
      byLevel[r.level] = (byLevel[r.level] || 0) + 1;
    }
    return { byKind, byTopic, byLevel };
  }, [enrichedAll]);

  // Filtered + sorted results
  const filteredResults = useMemo(() => {
    let list = enrichedAll.filter((r) => {
      if (activeTab === "curated" && !r.is_ai_curated) return false;
      if (activeTab === "community" && r.is_ai_curated) return false;
      if (activeTab === "saved" && !savedSet.has(r.id)) return false;
      if (activeTab === "recent" && !openedMap.has(r.id)) return false;

      if (selectedCollectionId) {
        const col = allCollections.find((c) => c.id === selectedCollectionId);
        if (col && !col.resourceIds.includes(r.id)) return false;
      }

      if (selectedKinds.length > 0 && !selectedKinds.includes(r.kind)) return false;
      if (
        selectedTopics.length > 0 &&
        !selectedTopics.some((t) => t.toLowerCase() === r.subject.toLowerCase())
      ) {
        return false;
      }
      if (
        selectedLevels.length > 0 &&
        !selectedLevels.some((l) => l.toLowerCase() === r.level.toLowerCase())
      ) {
        return false;
      }
      if (timeFilter === "short" && r.estimatedMinutes >= 20) return false;
      if (timeFilter === "medium" && (r.estimatedMinutes < 20 || r.estimatedMinutes > 30)) {
        return false;
      }
      if (timeFilter === "long" && r.estimatedMinutes <= 30) return false;
      if (freeOnly && !r.isFree) return false;
      if (sourceFilter === "curated" && !r.is_ai_curated) return false;
      if (sourceFilter === "community" && r.is_ai_curated) return false;

      if (query.trim()) {
        const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
        const corpus =
          `${r.title} ${r.subject} ${r.author} ${r.description || ""} ${(r.tags || []).join(" ")}`.toLowerCase();
        if (!terms.every((t) => corpus.includes(t))) return false;
      }

      return true;
    });

    if (activeTab === "recent") {
      list = [...list].sort(
        (a, b) => (openedMap.get(b.id) || 0) - (openedMap.get(a.id) || 0),
      );
    } else if (sortBy === "alphabetical") {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === "shortest") {
      list = [...list].sort((a, b) => a.estimatedMinutes - b.estimatedMinutes);
    } else if (sortBy === "newest") {
      list = [...list].sort(
        (a, b) =>
          Number(b.isNew) - Number(a.isNew) || (b.createdAt || 0) - (a.createdAt || 0),
      );
    } else {
      list = [...list].sort((a, b) => {
        const aDomain = a.subject.toLowerCase() === focusDomain.toLowerCase() ? 1 : 0;
        const bDomain = b.subject.toLowerCase() === focusDomain.toLowerCase() ? 1 : 0;
        return bDomain - aDomain || Number(b.trending) - Number(a.trending);
      });
    }

    return list;
  }, [
    enrichedAll,
    activeTab,
    savedSet,
    openedMap,
    selectedCollectionId,
    allCollections,
    selectedKinds,
    selectedTopics,
    selectedLevels,
    timeFilter,
    freeOnly,
    sourceFilter,
    query,
    sortBy,
    focusDomain,
  ]);

  const displayedResults = useMemo(
    () => filteredResults.slice(0, visibleCount),
    [filteredResults, visibleCount],
  );

  // Actions
  const recordSearch = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    updateLib((prev) => ({
      ...prev,
      recentSearches: [clean, ...prev.recentSearches.filter((s) => s !== clean)].slice(0, 6),
    }));
  };

  const handleToggleSave = (r: EnrichedResource) => {
    const alreadySaved = savedSet.has(r.id);
    haptic(alreadySaved ? "tap" : "success");
    updateLib((prev) => ({
      ...prev,
      savedIds: alreadySaved
        ? prev.savedIds.filter((id) => id !== r.id)
        : [r.id, ...prev.savedIds],
    }));
    toast(alreadySaved ? "Removed from Saved" : "Saved to My Library", {
      description: r.title,
      action: {
        label: "Undo",
        onClick: () => {
          updateLib((prev) => ({
            ...prev,
            savedIds: alreadySaved
              ? [r.id, ...prev.savedIds]
              : prev.savedIds.filter((id) => id !== r.id),
          }));
        },
      },
    });
  };

  const handleDismiss = (r: EnrichedResource) => {
    haptic("tap");
    updateLib((prev) => ({
      ...prev,
      dismissedIds: prev.dismissedIds.includes(r.id)
        ? prev.dismissedIds
        : [...prev.dismissedIds, r.id],
    }));
    toast("Hidden from your feed", {
      description: r.title,
      action: {
        label: "Undo",
        onClick: () => {
          updateLib((prev) => ({
            ...prev,
            dismissedIds: prev.dismissedIds.filter((id) => id !== r.id),
          }));
        },
      },
    });
  };

  const handleInspect = (r: EnrichedResource) => {
    haptic("tap");
    updateLib((prev) => ({
      ...prev,
      openedHistory: [
        { id: r.id, openedAt: Date.now() },
        ...prev.openedHistory.filter((x) => x.id !== r.id),
      ].slice(0, 25),
      progressMap: {
        ...prev.progressMap,
        [r.id]:
          prev.progressMap[r.id] === "completed" ? "completed" : "in-progress",
      },
    }));
    setDetailResource(r);
  };

  const handleOpenExternal = (r: EnrichedResource) => {
    haptic("tap");
    updateLib((prev) => ({
      ...prev,
      openedHistory: [
        { id: r.id, openedAt: Date.now() },
        ...prev.openedHistory.filter((x) => x.id !== r.id),
      ].slice(0, 25),
      progressMap: {
        ...prev.progressMap,
        [r.id]:
          prev.progressMap[r.id] === "completed" ? "completed" : "in-progress",
      },
    }));
    onOpenExternalSideEffects(r);
  };

  const handleMarkCompleted = (r: EnrichedResource) => {
    const alreadyAwarded = libState.xpAwardedIds.includes(r.id);
    updateLib((prev) => ({
      ...prev,
      progressMap: { ...prev.progressMap, [r.id]: "completed" },
      xpAwardedIds: alreadyAwarded ? prev.xpAwardedIds : [...prev.xpAwardedIds, r.id],
    }));
    if (!alreadyAwarded && typeof (store as any).addXp === "function") {
      (store as any).addXp(15);
      toast.success("Resource completed! +15 XP earned", { description: r.title });
    } else {
      toast.success("Marked as completed", { description: r.title });
    }
  };

  const handleShare = async (r: EnrichedResource) => {
    const shareUrl = r.url || window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: r.title, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied to share", { description: r.title });
    } catch {
      toast.info("Ready to share", { description: shareUrl });
    }
  };

  const handleCopyLink = async (r: EnrichedResource) => {
    const link = r.url || window.location.href;
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied to clipboard");
    } catch {
      toast.info(link);
    }
  };

  const handleAddToPlan = (r: EnrichedResource) => {
    haptic("success");
    addResourceToTodayPlan(activeUserId, r);
    toast.success("Added to Today plan", {
      description: `${r.title} (${r.estimatedMinutes} min)`,
    });
  };

  const handleAddToCollection = (r: EnrichedResource, collectionId: string) => {
    const col = allCollections.find((c) => c.id === collectionId);
    if (!col) return;
    if (!col.isCustom) {
      toast.info("Built-in curated collections stay auto-organized. Create a custom collection to curate your own!");
      return;
    }
    updateLib((prev) => ({
      ...prev,
      customCollections: prev.customCollections.map((c) =>
        c.id === collectionId && !c.resourceIds.includes(r.id)
          ? { ...c, resourceIds: [r.id, ...c.resourceIds] }
          : c,
      ),
    }));
    haptic("success");
    toast.success(`Added to "${col.name}"`, { description: r.title });
  };

  const handleCreateCollection = (col: Omit<ResourceCollection, "id" | "resourceIds">) => {
    const created: ResourceCollection = {
      ...col,
      id: `custom_${Date.now()}`,
      resourceIds: [],
    };
    updateLib((prev) => ({
      ...prev,
      customCollections: [created, ...prev.customCollections],
    }));
    toast.success(`Collection "${created.name}" created`);
  };

  const handlePublish = async (payload: UploadPayload) => {
    const beforeIds = new Set(rawResources.map((r) => r.id));
    await onPublishResource(payload);
    // Mark latest user upload as pending review in client state
    window.setTimeout(() => {
      const localRaw = window.localStorage.getItem("uploaded_resources");
      if (localRaw) {
        try {
          const items = JSON.parse(localRaw);
          const newest = items.find((x: any) => !beforeIds.has(x.id));
          if (newest?.id) {
            updateLib((prev) => ({
              ...prev,
              pendingIds: [newest.id, ...prev.pendingIds],
            }));
          }
        } catch {
          // Ignore parse errors
        }
      }
    }, 100);
  };

  const clearAllFilters = () => {
    setQuery("");
    setSelectedKinds([]);
    setSelectedTopics([]);
    setSelectedLevels([]);
    setTimeFilter("all");
    setFreeOnly(false);
    setSourceFilter("all");
    setSelectedCollectionId(null);
  };

  const activeFilterChips: Array<{ key: string; label: string; onRemove: () => void }> = [];
  if (query.trim()) {
    activeFilterChips.push({
      key: "q",
      label: `"${query.trim()}"`,
      onRemove: () => setQuery(""),
    });
  }
  selectedKinds.forEach((k) =>
    activeFilterChips.push({
      key: `k-${k}`,
      label: k,
      onRemove: () => setSelectedKinds((prev) => prev.filter((x) => x !== k)),
    }),
  );
  selectedTopics.forEach((t) =>
    activeFilterChips.push({
      key: `t-${t}`,
      label: t,
      onRemove: () => setSelectedTopics((prev) => prev.filter((x) => x !== t)),
    }),
  );
  selectedLevels.forEach((l) =>
    activeFilterChips.push({
      key: `l-${l}`,
      label: l,
      onRemove: () => setSelectedLevels((prev) => prev.filter((x) => x !== l)),
    }),
  );
  if (timeFilter !== "all") {
    const tf = TIME_FILTERS.find((x) => x.id === timeFilter);
    activeFilterChips.push({
      key: "time",
      label: tf?.label || timeFilter,
      onRemove: () => setTimeFilter("all"),
    });
  }
  if (freeOnly) {
    activeFilterChips.push({
      key: "free",
      label: "Free only",
      onRemove: () => setFreeOnly(false),
    });
  }
  if (sourceFilter !== "all") {
    activeFilterChips.push({
      key: "src",
      label: sourceFilter === "curated" ? "Curated" : "Community",
      onRemove: () => setSourceFilter("all"),
    });
  }
  if (selectedCollectionId) {
    const col = allCollections.find((c) => c.id === selectedCollectionId);
    activeFilterChips.push({
      key: "col",
      label: col ? `${col.emoji} ${col.name}` : "Collection",
      onRemove: () => setSelectedCollectionId(null),
    });
  }

  // Mobile horizontal swipe between tabs
  const bindTabSwipe = useDrag(
    ({ active, movement: [mx], velocity: [vx], direction: [dx], event }) => {
      const pointerType = (event as PointerEvent | undefined)?.pointerType;
      if (pointerType && pointerType === "mouse") return;
      if (active) return;
      const idx = BROWSE_TABS.findIndex((t) => t.id === activeTab);
      if (mx < -64 || (vx > 0.5 && dx < 0 && mx < -24)) {
        if (idx < BROWSE_TABS.length - 1) {
          setActiveTab(BROWSE_TABS[idx + 1].id);
        }
      } else if (mx > 64 || (vx > 0.5 && dx > 0 && mx > 24)) {
        if (idx > 0) {
          setActiveTab(BROWSE_TABS[idx - 1].id);
        }
      }
    },
    { axis: "x", filterTaps: true, pointer: { touch: true } },
  );

  // Arrow-key navigation between cards
  const handleCardKeyNavigate = (e: React.KeyboardEvent, current: EnrichedResource) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key)) return;
    const cards = Array.from(
      document.querySelectorAll<HTMLElement>('[data-resource-card="true"]'),
    );
    const currentIndex = cards.indexOf(e.currentTarget as HTMLElement);
    if (currentIndex === -1) return;
    e.preventDefault();
    const delta = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
    const nextIdx = Math.max(0, Math.min(cards.length - 1, currentIndex + delta));
    cards[nextIdx]?.focus();
  };

  // My Library counts & Weekly reading goal
  const inProgressItems = useMemo(
    () => enrichedAll.filter((r) => libState.progressMap[r.id] === "in-progress"),
    [enrichedAll, libState.progressMap],
  );
  const completedItems = useMemo(
    () => enrichedAll.filter((r) => libState.progressMap[r.id] === "completed"),
    [enrichedAll, libState.progressMap],
  );
  const savedItems = useMemo(
    () => enrichedAll.filter((r) => savedSet.has(r.id)),
    [enrichedAll, savedSet],
  );
  const weeklyGoalTarget = 4;
  const weeklyReadDone = Math.min(weeklyGoalTarget, completedItems.length);

  const toggleInArray = <T,>(arr: T[], val: T): T[] =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const visibleKinds = useMemo(
    () => ALL_KINDS.filter((k) => (filterCounts.byKind[k] || 0) > 0),
    [filterCounts.byKind],
  );
  const visibleTopics = useMemo(
    () => ALL_TOPICS.filter((t) => (filterCounts.byTopic[t] || 0) > 0),
    [filterCounts.byTopic],
  );
  const visibleLevels = useMemo(
    () => ALL_LEVELS.filter((l) => (filterCounts.byLevel[l] || 0) > 0),
    [filterCounts.byLevel],
  );

  const filterSidebarContent = (
    <div className="space-y-1">
      <Accordion type="multiple" defaultValue={["type", "topic"]}>
        <AccordionItem value="type">
          <AccordionTrigger className="text-sm font-semibold">Type</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-2">
              {visibleKinds.map((kind) => {
                const checked = selectedKinds.includes(kind);
                return (
                  <label
                    key={kind}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs font-medium text-text hover:bg-surface-2/70 cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() =>
                          setSelectedKinds((p) => toggleInArray(p, kind))
                        }
                        aria-label={`Filter by ${kind}`}
                      />
                      <ResourceTypeIcon
                        kind={kind}
                        className="h-3.5 w-3.5 shrink-0 text-text-muted"
                      />
                      <span className="truncate">{kind}</span>
                    </span>
                    <span className="tabular-nums text-[11px] text-text-muted">
                      {filterCounts.byKind[kind]}
                    </span>
                  </label>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="topic">
          <AccordionTrigger className="text-sm font-semibold">Topic</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-2">
              {visibleTopics.map((topic) => {
                const checked = selectedTopics.includes(topic);
                return (
                  <label
                    key={topic}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs font-medium text-text hover:bg-surface-2/70 cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() =>
                          setSelectedTopics((p) => toggleInArray(p, topic))
                        }
                        aria-label={`Filter by ${topic}`}
                      />
                      <span className="truncate">{topic}</span>
                    </span>
                    <span className="tabular-nums text-[11px] text-text-muted">
                      {filterCounts.byTopic[topic]}
                    </span>
                  </label>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="level">
          <AccordionTrigger className="text-sm font-semibold">Level</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-2">
              {visibleLevels.map((lvl) => {
                const checked = selectedLevels.includes(lvl);
                return (
                  <label
                    key={lvl}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1 text-xs font-medium text-text hover:bg-surface-2/70 cursor-pointer"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() =>
                          setSelectedLevels((p) => toggleInArray(p, lvl))
                        }
                        aria-label={`Filter by ${lvl}`}
                      />
                      <span className="truncate">{lvl}</span>
                    </span>
                    <span className="tabular-nums text-[11px] text-text-muted">
                      {filterCounts.byLevel[lvl]}
                    </span>
                  </label>
                );
              })}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="time">
          <AccordionTrigger className="text-sm font-semibold">Time</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-2">
              {TIME_FILTERS.map((tf) => (
                <label
                  key={tf.id}
                  className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1 text-xs font-medium text-text hover:bg-surface-2/70 cursor-pointer"
                >
                  <Checkbox
                    checked={timeFilter === tf.id}
                    onCheckedChange={() =>
                      setTimeFilter(timeFilter === tf.id ? "all" : tf.id)
                    }
                    aria-label={tf.label}
                  />
                  <span>{tf.label}</span>
                </label>
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="source">
          <AccordionTrigger className="text-sm font-semibold">Source</AccordionTrigger>
          <AccordionContent className="space-y-3">
            <div className="space-y-2">
              {(
                [
                  { id: "all", label: "All sources" },
                  { id: "curated", label: "Curated web" },
                  { id: "community", label: "Community uploads" },
                ] as const
              ).map((src) => (
                <label
                  key={src.id}
                  className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1 text-xs font-medium text-text hover:bg-surface-2/70 cursor-pointer"
                >
                  <Checkbox
                    checked={sourceFilter === src.id}
                    onCheckedChange={() => setSourceFilter(src.id)}
                    aria-label={src.label}
                  />
                  <span>{src.label}</span>
                </label>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-surface-2/50 px-3 py-2">
              <span className="text-xs font-semibold text-text">Free only</span>
              <Switch
                checked={freeOnly}
                onCheckedChange={setFreeOnly}
                aria-label="Filter free resources only"
              />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );

  const relatedForDetail = useMemo(() => {
    if (!detailResource) return [];
    return enrichedAll
      .filter(
        (r) =>
          r.id !== detailResource.id &&
          r.subject.toLowerCase() === detailResource.subject.toLowerCase(),
      )
      .slice(0, 5);
  }, [detailResource, enrichedAll]);

  const scrollCollections = (dir: -1 | 1) => {
    const el = collectionsCarouselRef.current;
    if (!el) return;
    el.scrollBy({
      left: dir * 280,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-5 md:px-6 md:py-6">
      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/40 bg-warning/15 px-4 py-3 text-sm text-text"
        >
          <div className="flex items-center gap-2.5">
            <WifiOff className="h-4 w-4 text-warning shrink-0" />
            <span className="font-medium">
              You&apos;re offline. Showing cached resources from your device.
            </span>
          </div>
          <Badge variant="warning" size="sm">
            {enrichedAll.length} cached
          </Badge>
        </div>
      )}

      {/* =================================================================== */}
      {/* 1. PAGE HEADER (Single clean header — no duplicate title/hamburger) */}
      {/* =================================================================== */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-text-muted">
            <HouseDoor className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Home</span>
            <ChevronRight className="h-3 w-3 opacity-60" aria-hidden="true" />
            <span className="font-semibold text-text">Resource Hub</span>
          </nav>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            Resource Hub
          </h1>
          <p className="mt-0.5 text-sm text-text-muted">
            Curated learning guides, interactive labs, and peer-shared notes tailored to your track.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => setActiveTab("saved")}
            className="h-11 sm:h-10 rounded-xl gap-2"
          >
            <BookmarkFill className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Saved ({savedItems.length})</span>
          </Button>
          <Button
            magnetic
            onClick={() => setUploadOpen(true)}
            className="h-11 sm:h-10 rounded-xl gap-2"
          >
            <PlusLg className="h-4 w-4" aria-hidden="true" />
            <span>Share a resource</span>
          </Button>
        </div>
      </header>

      {/* =================================================================== */}
      {/* 2. HERO SEARCH + TOPIC CHIPS + LIVE SUGGESTIONS                     */}
      {/* =================================================================== */}
      <section aria-label="Search resources" className="space-y-3">
        <div className="relative">
          <div className="flex items-center gap-2 rounded-2xl border border-border bg-surface p-2 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/30">
            <span className="pl-2.5 text-text-muted">
              <Search className="h-4 w-4" aria-hidden="true" />
            </span>
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  recordSearch(query);
                  setSearchFocused(false);
                } else if (e.key === "Escape") {
                  setSearchFocused(false);
                }
              }}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ROTATING_PLACEHOLDERS[placeholderIdx]}
              aria-label="Search resources by topic, title, or author"
              className="h-10 flex-1 min-w-0 bg-transparent text-sm text-text placeholder:text-text-muted focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-text-muted hover:bg-surface-2 hover:text-text cursor-pointer"
              >
                <XLg className="h-3.5 w-3.5" />
              </button>
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <kbd className="hidden md:inline-flex items-center rounded-lg border border-border bg-surface-2 px-2 py-1 font-sans text-[11px] font-semibold text-text-muted">
                  /
                </kbd>
              </TooltipTrigger>
              <TooltipContent>Press / to search, Ctrl+K for command palette</TooltipContent>
            </Tooltip>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                if (window.innerWidth < 1280) setMobileFilterOpen(true);
                else setDesktopFiltersVisible((v) => !v);
              }}
              className="h-10 rounded-xl gap-1.5 px-3 shrink-0"
              aria-label="Toggle filters"
            >
              <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                Filters{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ""}
              </span>
            </Button>
          </div>

          {/* Live Suggestions Dropdown */}
          <AnimatePresence>
            {searchFocused &&
              (query.trim().length > 0 || searchSuggestions.recent.length > 0) && (
                <motion.div
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={SPRING_TOKENS.snappy}
                  className="absolute left-0 right-0 top-full z-30 mt-2 rounded-2xl border border-border bg-surface p-3 shadow-xl"
                >
                  {searchSuggestions.recent.length > 0 && !query.trim() && (
                    <div className="mb-3">
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                        Recent Searches
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5 px-2">
                        {searchSuggestions.recent.map((term) => (
                          <button
                            key={term}
                            type="button"
                            onMouseDown={() => setQuery(term)}
                            className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-text hover:border-primary/40 cursor-pointer"
                          >
                            <Clock className="h-3 w-3 text-text-muted" />
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchSuggestions.topics.length > 0 && (
                    <div className="mb-2">
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                        Topics
                      </p>
                      <div className="mt-1 flex flex-wrap gap-1.5 px-2">
                        {searchSuggestions.topics.map((topic) => (
                          <button
                            key={topic}
                            type="button"
                            onMouseDown={() => {
                              setSelectedTopics([topic]);
                              setQuery("");
                            }}
                            className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary cursor-pointer"
                          >
                            {topic}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchSuggestions.resources.length > 0 && (
                    <div>
                      <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                        Matching Resources
                      </p>
                      <div className="mt-1 space-y-1">
                        {searchSuggestions.resources.map((res) => (
                          <button
                            key={res.id}
                            type="button"
                            onMouseDown={() => handleInspect(res)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-xs hover:bg-surface-2 cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <ResourceTypeIcon
                                kind={res.kind}
                                className="h-3.5 w-3.5 text-primary shrink-0"
                              />
                              <span className="truncate font-semibold text-text">
                                {res.title}
                              </span>
                            </span>
                            <span className="shrink-0 text-[11px] text-text-muted">
                              {res.subject}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
          </AnimatePresence>
        </div>

        {/* Quick Topic Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {QUICK_TOPICS.map((chip) => {
            const active = query.toLowerCase() === chip.query;
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  haptic("tap");
                  setQuery(active ? "" : chip.query);
                  if (!active) recordSearch(chip.label);
                }}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border bg-surface text-text hover:bg-surface-2",
                )}
              >
                {chip.icon}
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* =================================================================== */}
      {/* 3. FEATURED BAND ("Start Here" Hero + 2 Stacked Quick Paths)        */}
      {/* =================================================================== */}
      {!query.trim() && activeFilterChips.length === 0 && activeTab === "all" && (
        <section aria-label="Featured starting paths" className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Start Here Hero */}
          <div
            className="relative overflow-hidden rounded-[20px] border border-primary/25 p-5 sm:p-6 lg:col-span-7 flex flex-col justify-between shadow-sm"
            style={{
              background:
                "linear-gradient(135deg, color-mix(in srgb, var(--primary) 16%, var(--surface)), color-mix(in srgb, var(--accent) 10%, var(--surface)))",
            }}
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="subtle" size="sm">
                  <Stars className="h-3 w-3" />
                  Start Here · {focusDomain} ({userProficiency})
                </Badge>
                <span className="text-xs font-semibold text-text-muted">
                  {startHerePath.length} curated steps
                </span>
              </div>

              <h2 className="mt-2.5 font-display text-xl font-extrabold text-text sm:text-2xl">
                Guided {focusDomain} Learning Path
              </h2>
              <p className="mt-1 text-sm text-text-muted max-w-xl">
                Skip the link overload. Work through these high-signal docs and tutorials in order
                to build job-ready fluency faster.
              </p>

              <ol className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {startHerePath.map((item, idx) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleInspect(item)}
                      className="flex w-full items-center gap-2.5 rounded-xl border border-border/80 bg-surface/90 p-2.5 text-left transition-colors hover:border-primary/45 hover:bg-surface cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-text">{item.title}</p>
                        <p className="text-[10px] text-text-muted">
                          {item.kind} · {item.estimatedMinutes} min
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button
                magnetic
                onClick={() => {
                  if (startHerePath[0]) handleInspect(startHerePath[0]);
                }}
                className="rounded-xl gap-2"
              >
                <Signpost2 className="h-4 w-4" aria-hidden="true" />
                <span>Begin path</span>
              </Button>
              <span className="text-xs font-medium text-text-muted">
                Est. total:{" "}
                {startHerePath.reduce((acc, x) => acc + x.estimatedMinutes, 0)} min
              </span>
            </div>
          </div>

          {/* Right 2 Stacked Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
              transition={SPRING_TOKENS.snappy}
              onClick={() => {
                setSelectedTopics([]);
                setQuery("architecture");
              }}
              className="flex items-start gap-3.5 rounded-[20px] border border-border bg-surface p-5 text-left shadow-sm transition-colors hover:border-primary/40 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                style={{
                  background:
                    "linear-gradient(135deg, color-mix(in srgb, var(--accent) 18%, transparent), transparent)",
                  borderColor: "color-mix(in srgb, var(--accent) 30%, transparent)",
                  color: "var(--accent)",
                }}
              >
                <BriefcaseFill className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <Badge variant="outline" size="sm" className="mb-1">
                  Career Track
                </Badge>
                <h3 className="font-display text-base font-bold text-text">Interview Prep</h3>
                <p className="mt-0.5 text-xs text-text-muted">
                  System architecture, SQL indexing, and deep-dive engineering guides for technical interviews.
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-text-muted shrink-0 mt-1" />
            </motion.button>

            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { y: -2 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
              transition={SPRING_TOKENS.snappy}
              onClick={() => {
                setSelectedKinds(["Interactive", "Course"]);
              }}
              className="flex items-start gap-3.5 rounded-[20px] border border-border bg-surface p-5 text-left shadow-sm transition-colors hover:border-primary/40 hover:shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                style={{
                  background:
                    "linear-gradient(135deg, color-mix(in srgb, var(--success) 18%, transparent), transparent)",
                  borderColor: "color-mix(in srgb, var(--success) 30%, transparent)",
                  color: "var(--success)",
                }}
              >
                <Joystick className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <Badge variant="success" size="sm" className="mb-1">
                  Hands-On
                </Badge>
                <h3 className="font-display text-base font-bold text-text">Learn by Doing</h3>
                <p className="mt-0.5 text-xs text-text-muted">
                  Playgrounds, project templates, and interactive courses you can apply right away.
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-text-muted shrink-0 mt-1" />
            </motion.button>
          </div>
        </section>
      )}

      {/* =================================================================== */}
      {/* 4. COLLECTIONS ROW (Horizontal Snap Carousel + Drop Targets)        */}
      {/* =================================================================== */}
      <section aria-label="Curated and personal collections" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CollectionFill className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-text">
              Collections
            </h2>
            <span className="hidden sm:inline text-xs text-text-muted">
              Drag any resource card onto a custom collection to add it
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="xs"
              variant="outline"
              onClick={() => setCollectionModalOpen(true)}
              className="rounded-lg gap-1"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>New collection</span>
            </Button>
            <div className="hidden md:flex items-center gap-1">
              <button
                type="button"
                aria-label="Scroll collections left"
                onClick={() => scrollCollections(-1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:text-text cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Scroll collections right"
                onClick={() => scrollCollections(1)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:text-text cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={collectionsCarouselRef}
          className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar [mask-image:linear-gradient(to_right,transparent,black_2%,black_98%,transparent)]"
        >
          {allCollections.map((col) => {
            const isSelected = selectedCollectionId === col.id;
            const totalMinutes = col.resourceIds.reduce((sum, id) => {
              const found = enrichedAll.find((r) => r.id === id);
              return sum + (found?.estimatedMinutes || 15);
            }, 0);
            const isDropTarget = dragOverColId === col.id;

            return (
              <button
                key={col.id}
                type="button"
                onClick={() =>
                  setSelectedCollectionId(isSelected ? null : col.id)
                }
                onDragOver={(e) => {
                  if (!col.isCustom) return;
                  e.preventDefault();
                  setDragOverColId(col.id);
                }}
                onDragLeave={() => setDragOverColId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverColId(null);
                  const resId = e.dataTransfer.getData("text/edusync-resource-id");
                  const dropped = enrichedAll.find((r) => r.id === resId);
                  if (dropped) handleAddToCollection(dropped, col.id);
                }}
                className={cn(
                  "flex w-60 shrink-0 snap-start flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected || isDropTarget
                    ? "border-primary bg-primary/10 shadow-md"
                    : "border-border bg-surface shadow-xs hover:border-primary/40 hover:shadow-sm",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-lg border"
                    style={{
                      background: `linear-gradient(135deg, color-mix(in srgb, var(--${col.colorToken}) 18%, transparent), transparent)`,
                      borderColor: `color-mix(in srgb, var(--${col.colorToken}) 30%, transparent)`,
                    }}
                  >
                    {col.emoji}
                  </span>
                  {col.isCustom && (
                    <Badge variant="outline" size="sm">
                      {col.isPublic ? "Public" : "Private"}
                    </Badge>
                  )}
                </div>

                <div className="mt-3">
                  <h3 className="font-display text-sm font-bold text-text truncate">
                    {col.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-text-muted tabular-nums">
                    {col.resourceIds.length} items · ~{totalMinutes} min
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* =================================================================== */}
      {/* 5. PERSONAL LIBRARY STRIP (Weekly Reading Goal + Quick Status)      */}
      {/* =================================================================== */}
      <section
        aria-label="My Library summary"
        className="grid grid-cols-1 gap-4 rounded-2xl border border-border bg-surface p-4 shadow-xs md:grid-cols-12 md:items-center"
      >
        <div className="flex items-center gap-3.5 md:col-span-5">
          <ProgressRing
            value={(weeklyReadDone / weeklyGoalTarget) * 100}
            size={56}
            strokeWidth={5}
            label="Weekly reading goal"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Weekly Reading Goal
            </p>
            <p className="font-display text-base font-bold text-text tabular-nums">
              {weeklyReadDone} of {weeklyGoalTarget} resources this week
            </p>
            <p className="text-xs text-text-muted">
              Mark resources completed inside their detail sheet to earn +15 XP.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 md:col-span-7 md:justify-end">
          {(
            [
              { id: "saved", label: "Saved", count: savedItems.length, tab: "saved" as const },
              { id: "in-progress", label: "In progress", count: inProgressItems.length, tab: "recent" as const },
              { id: "completed", label: "Completed", count: completedItems.length, tab: "all" as const },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => {
                setLibraryFilter(pill.id);
                setActiveTab(pill.tab);
              }}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors cursor-pointer",
                libraryFilter === pill.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-surface-2/60 text-text hover:bg-surface-2",
              )}
            >
              <span>{pill.label}</span>
              <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold text-text tabular-nums">
                {pill.count}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* =================================================================== */}
      {/* 6. BROWSE TABS + 2-PANE STICKY FILTERS + RESULTS GRID               */}
      {/* =================================================================== */}
      <section aria-label="Browse resource catalog" className="space-y-4">
        <div className="overflow-x-auto no-scrollbar">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as ResourceBrowseTab)}
          >
            <TabsList className="w-max min-w-full sm:min-w-0">
              {BROWSE_TABS.map((t) => (
                <TabsTrigger key={t.id} value={t.id}>
                  {t.label}
                  {t.id === "saved" && savedItems.length > 0 && (
                    <span className="ml-1 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                      {savedItems.length}
                    </span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <div {...(bindTabSwipe() as any)} className="flex items-start gap-6 touch-pan-y">
          {/* Desktop Sticky Filter Sidebar (264px fixed, hidden below 1280px) */}
          {desktopFiltersVisible && (
            <aside
              aria-label="Resource filters"
              className="hidden xl:block w-[264px] shrink-0 sticky top-4 max-h-[calc(100vh-5.5rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-xs"
            >
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-text">Filters</h2>
                {activeFilterChips.length > 0 && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>
              {filterSidebarContent}
            </aside>
          )}

          {/* Right Results Column */}
          <div className="min-w-0 flex-1 space-y-4">
            {/* Results Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setMobileFilterOpen(true)}
                  className="xl:hidden h-9 rounded-xl gap-1.5"
                >
                  <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Filters{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ""}
                  </span>
                </Button>
                <p
                  aria-live="polite"
                  className="text-sm font-semibold text-text tabular-nums"
                >
                  {filteredResults.length}{" "}
                  {filteredResults.length === 1 ? "resource" : "resources"}
                </p>

                {activeFilterChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.onRemove}
                    className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary hover:bg-primary/15 cursor-pointer"
                  >
                    <span>{chip.label}</span>
                    <XLg className="h-2.5 w-2.5" aria-hidden="true" />
                  </button>
                ))}

                {activeFilterChips.length > 1 && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-xs font-semibold text-text-muted hover:text-text underline cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <Select
                  value={sortBy}
                  onValueChange={(v) => setSortBy(v as ResourceSortOption)}
                >
                  <SelectTrigger className="h-9 w-40 rounded-xl text-xs" aria-label="Sort resources">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="relevant">Most relevant</SelectItem>
                    <SelectItem value="newest">Newest first</SelectItem>
                    <SelectItem value="shortest">Shortest time</SelectItem>
                    <SelectItem value="alphabetical">A – Z</SelectItem>
                  </SelectContent>
                </Select>

                <div
                  className="inline-flex items-center rounded-xl border border-border bg-surface-2 p-0.5"
                  role="group"
                  aria-label="View density"
                >
                  {(
                    [
                      { id: "grid", label: "Grid view", icon: <Grid className="h-3.5 w-3.5" /> },
                      { id: "list", label: "List view", icon: <ViewList className="h-3.5 w-3.5" /> },
                      { id: "compact", label: "Compact view", icon: <ListUl className="h-3.5 w-3.5" /> },
                    ] as const
                  ).map((mode) => (
                    <Tooltip key={mode.id}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-label={mode.label}
                          aria-pressed={viewMode === mode.id}
                          onClick={() => setViewMode(mode.id)}
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-lg transition-colors cursor-pointer",
                            viewMode === mode.id
                              ? "bg-surface text-primary shadow-xs"
                              : "text-text-muted hover:text-text",
                          )}
                        >
                          {mode.icon}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>{mode.label}</TooltipContent>
                    </Tooltip>
                  ))}
                </div>
              </div>
            </div>

            {/* Cards Grid / List / Compact or Skeleton / EmptyState */}
            {loading ? (
              <div
                className={cn(
                  "grid gap-5 items-stretch",
                  viewMode === "grid" &&
                    "grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))]",
                  viewMode === "list" && "grid-cols-1",
                  viewMode === "compact" &&
                    "grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))]",
                )}
              >
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="min-w-0 h-full">
                    <ResourceCardSkeleton variant={viewMode} />
                  </div>
                ))}
              </div>
            ) : filteredResults.length === 0 ? (
              activeTab === "saved" ? (
                <EmptyState
                  icon={<BookmarkFill className="h-6 w-6" />}
                  title="No saved resources yet"
                  description="Bookmark guides, courses, or interactive docs to build your personal study shelf."
                  primaryAction={{
                    label: "Explore Curated",
                    onClick: () => setActiveTab("curated"),
                  }}
                />
              ) : activeTab === "community" ? (
                <EmptyState
                  icon={<Award className="h-6 w-6" />}
                  title="No community uploads match"
                  description="Be the first in your cohort to share a helpful study guide, repo, or cheatsheet."
                  primaryAction={{
                    label: "Share a resource",
                    onClick: () => setUploadOpen(true),
                  }}
                />
              ) : activeTab === "recent" ? (
                <EmptyState
                  icon={<Clock className="h-6 w-6" />}
                  title="No recently opened resources"
                  description="Resources you inspect or open will appear here for quick pick-up."
                  primaryAction={{
                    label: "Browse All Resources",
                    onClick: () => setActiveTab("all"),
                  }}
                />
              ) : (
                <EmptyState
                  icon={<BookHalf className="h-6 w-6" />}
                  title="No matching resources found"
                  description="Try removing a filter or searching for a broader topic like React, SQL, or PyTorch."
                  primaryAction={{
                    label: "Clear all filters",
                    icon: <ArrowCounterclockwise className="h-4 w-4" />,
                    onClick: clearAllFilters,
                  }}
                  secondaryAction={{
                    label: "Explore React",
                    onClick: () => {
                      clearAllFilters();
                      setQuery("react");
                    },
                  }}
                />
              )
            ) : (
              <>
                <StaggerList
                  className={cn(
                    "grid gap-5 items-stretch",
                    viewMode === "grid" &&
                      "grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))]",
                    viewMode === "list" && "grid-cols-1",
                    viewMode === "compact" &&
                      "grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))]",
                  )}
                >
                  {displayedResults.map((res) => (
                    <StaggerItem key={res.id} layout className="min-w-0 h-full">
                      <ResourceCard
                        resource={res}
                        variant={viewMode}
                        isSaved={savedSet.has(res.id)}
                        isOpened={openedMap.has(res.id)}
                        progress={libState.progressMap[res.id] || "not-started"}
                        collections={libState.customCollections}
                        canDelete={Boolean(activeUserId && res.userId === activeUserId)}
                        onInspect={handleInspect}
                        onOpenExternal={handleOpenExternal}
                        onToggleSave={handleToggleSave}
                        onDismiss={handleDismiss}
                        onShare={handleShare}
                        onCopyLink={handleCopyLink}
                        onAddToPlan={handleAddToPlan}
                        onAddToCollection={handleAddToCollection}
                        onReport={(r) =>
                          toast.info("Resource flagged for review", { description: r.title })
                        }
                        onDelete={(r) => onDeleteResource(r.id)}
                        onKeyNavigate={handleCardKeyNavigate}
                      />
                    </StaggerItem>
                  ))}
                </StaggerList>

                {visibleCount < filteredResults.length && (
                  <div className="flex justify-center pt-2">
                    <Button
                      variant="outline"
                      loading={loadingMore}
                      onClick={() => {
                        setLoadingMore(true);
                        window.setTimeout(() => {
                          setVisibleCount((v) => v + 6);
                          setLoadingMore(false);
                        }, 220);
                      }}
                      className="rounded-xl"
                    >
                      Load more ({filteredResults.length - visibleCount} remaining)
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Mobile Bottom Sheet Filters (Vaul with Snap Points) */}
      <Drawer
        open={mobileFilterOpen}
        onOpenChange={setMobileFilterOpen}
        snapPoints={[0.55, 0.9]}
      >
        <DrawerContent className="max-h-[90vh]">
          <DrawerHeader>
            <DrawerTitle>Filter Resources</DrawerTitle>
            <DrawerDescription>
              Refine by format, topic, level, and study duration.
            </DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-4">{filterSidebarContent}</div>
          <DrawerFooter className="flex-row gap-2 border-t border-border">
            <Button variant="outline" className="flex-1" onClick={clearAllFilters}>
              Reset
            </Button>
            <Button className="flex-1" onClick={() => setMobileFilterOpen(false)}>
              Apply ({filteredResults.length})
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Detail Drawer / Mobile Sheet */}
      <ResourceDetailDrawer
        resource={detailResource}
        open={Boolean(detailResource)}
        onOpenChange={(open) => {
          if (!open) setDetailResource(null);
        }}
        isSaved={detailResource ? savedSet.has(detailResource.id) : false}
        progress={
          detailResource
            ? libState.progressMap[detailResource.id] || "not-started"
            : "not-started"
        }
        note={detailResource ? libState.notesMap[detailResource.id] || "" : ""}
        relatedResources={relatedForDetail}
        onSaveNote={(id, noteText) =>
          updateLib((prev) => ({
            ...prev,
            notesMap: { ...prev.notesMap, [id]: noteText },
          }))
        }
        onOpenExternal={handleOpenExternal}
        onToggleSave={handleToggleSave}
        onAddToPlan={handleAddToPlan}
        onShare={handleShare}
        onMarkCompleted={handleMarkCompleted}
        onSelectRelated={handleInspect}
      />

      {/* Upload Stepper Modal */}
      <UploadResourceModal
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        availableCourses={availableCourses}
        authorName={store.user?.name || "Student"}
        onSubmit={handlePublish}
      />

      {/* Create Collection Modal */}
      <CollectionModal
        open={collectionModalOpen}
        onOpenChange={setCollectionModalOpen}
        onCreate={handleCreateCollection}
      />

      {/* Embedded Video Lesson Modal */}
      <Dialog open={Boolean(videoUrl)} onOpenChange={(o) => !o && onCloseVideo()}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden">
          <DialogHeader className="px-5 py-3.5 border-b border-border">
            <DialogTitle className="text-base truncate pr-8">{videoTitle}</DialogTitle>
          </DialogHeader>
          {videoUrl && (
            <div className="aspect-video w-full bg-black">
              <iframe
                src={videoUrl}
                title={videoTitle}
                className="h-full w-full"
                allowFullScreen
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Uploaded Document Viewer Modal */}
      <Dialog open={Boolean(viewingResource)} onOpenChange={(o) => !o && onCloseViewer()}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewingResource?.title || "Document Viewer"}</DialogTitle>
          </DialogHeader>
          {viewingResource?.fileContent ? (
            viewingResource.fileType?.startsWith("image/") ? (
              <img
                src={viewingResource.fileContent}
                alt={viewingResource.title}
                className="max-h-[420px] w-full rounded-xl object-contain"
              />
            ) : viewingResource.fileType?.includes("pdf") ? (
              <iframe
                src={viewingResource.fileContent}
                title={viewingResource.title}
                className="h-[460px] w-full rounded-xl border border-border"
              />
            ) : viewingResource.fileType?.startsWith("text/") ? (
              <pre className="whitespace-pre-wrap rounded-xl border border-border bg-surface-2 p-4 text-xs text-text">
                {viewingResource.fileContent}
              </pre>
            ) : (
              <div className="space-y-4 rounded-xl border border-border bg-surface-2/60 p-6 text-center">
                <p className="text-sm font-semibold text-text">
                  {viewingResource.fileName || "Attached document"}
                </p>
                <a
                  href={viewingResource.fileContent}
                  download={viewingResource.fileName || "resource"}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground"
                >
                  Download Document
                </a>
              </div>
            )
          ) : (
            <p className="text-sm text-text-muted">
              {viewingResource?.description || "No preview available for this item."}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
