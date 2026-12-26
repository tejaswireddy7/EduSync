import React, { useEffect, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Compass,
  FolderOpen,
  Home,
  MessageSquare,
  Palette,
  RefreshCw,
  Search,
  Sparkles,
  User,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useTheme } from "@/lib/theme";
import { useDashboardStore } from "@/lib/store";
import { useNotifications } from "@/lib/notifications-store";
import { toast } from "@/components/ui/toast";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PAGE_ITEMS = [
  { label: "Dashboard", path: "/", shortcut: "G D", icon: Home, keywords: "home overview" },
  {
    label: "Assessments",
    path: "/assessments",
    shortcut: "G A",
    icon: ClipboardCheck,
    keywords: "tests quizzes deadlines",
  },
  {
    label: "Messenger",
    path: "/chat",
    shortcut: "G M",
    icon: MessageSquare,
    keywords: "chat peers messages",
  },
  {
    label: "Analytics",
    path: "/evaluation",
    shortcut: "G E",
    icon: BarChart3,
    keywords: "evaluation scores progress",
  },
  {
    label: "Resource Hub",
    path: "/resources",
    shortcut: "G R",
    icon: FolderOpen,
    keywords: "library guides videos docs",
  },
  {
    label: "Profile & Settings",
    path: "/profile",
    shortcut: "G P",
    icon: User,
    keywords: "account streak badges",
  },
  {
    label: "Build my pathway (Onboarding)",
    path: "/onboarding",
    shortcut: "G O",
    icon: Compass,
    keywords: "onboarding pathway goals survey placement",
  },
];

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { theme, themes, setTheme } = useTheme();
  const store = useDashboardStore();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  const courses = useMemo(() => {
    const enrolled = store.enrolledCourses || [];
    const recommended = store.recommendations?.courses || [];
    const seen = new Set<string>();
    const combined: Array<{ id: string; title: string; domain?: string; progress?: number }> = [];
    for (const c of [...enrolled, ...recommended]) {
      const title = c?.title;
      if (!title || seen.has(title)) continue;
      seen.add(title);
      combined.push({
        id: String(c.id || title),
        title,
        domain: c.domain || c.category,
        progress: typeof c.progress === "number" ? c.progress : undefined,
      });
    }
    return combined.slice(0, 8);
  }, [store.enrolledCourses, store.recommendations]);

  const cachedResources = useMemo(
    () => (store.cachedMaterials || []).slice(0, 6),
    [store.cachedMaterials],
  );

  const cachedAssessments = useMemo(() => {
    if (typeof window === "undefined" || !window.localStorage || !store.user?.id) return [];
    const domain = store.surveyAnswers?.focusDomain || "Mobile";
    try {
      const raw = window.localStorage.getItem(`assessments_${store.user.id}_${domain}`);
      if (!raw) return [];
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list.slice(0, 6) : [];
    } catch {
      return [];
    }
  }, [store.user?.id, store.surveyAnswers?.focusDomain, open]);

  const goTo = (to: string, search?: Record<string, string>) => {
    onOpenChange(false);
    navigate({ to: to as any, ...(search ? { search: search as any } : {}) });
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Jump to page, course, resource, or theme..." />
      <CommandList>
        <CommandEmpty>No matching pages, courses, or themes found.</CommandEmpty>

        <CommandGroup heading="Pages">
          {PAGE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <CommandItem
                key={item.path}
                value={`${item.label} ${item.keywords}`}
                onSelect={() => goTo(item.path)}
              >
                <Icon className="text-primary" />
                <span>{item.label}</span>
                <CommandShortcut>{item.shortcut}</CommandShortcut>
              </CommandItem>
            );
          })}
          <CommandItem
            value="Retake survey onboarding pathway reset"
            onSelect={() => {
              onOpenChange(false);
              navigate({ to: "/onboarding" as any, search: { retake: "1" } as any });
            }}
          >
            <RefreshCw className="text-primary" />
            <span>Retake survey</span>
          </CommandItem>
        </CommandGroup>

        {courses.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Courses & Pathways">
              {courses.map((course) => (
                <CommandItem
                  key={course.id}
                  value={`course ${course.title} ${course.domain || ""}`}
                  onSelect={() => goTo("/course-learn", { course: course.title })}
                >
                  <BookOpen className="text-accent" />
                  <span className="truncate">{course.title}</span>
                  {course.progress !== undefined && (
                    <CommandShortcut>{course.progress}%</CommandShortcut>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {cachedAssessments.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Assessments">
              {cachedAssessments.map((ass: any) => (
                <CommandItem
                  key={ass.id}
                  value={`assessment ${ass.title} ${ass.subject || ""}`}
                  onSelect={() => goTo("/assessments")}
                >
                  <ClipboardCheck className="text-warning" />
                  <span className="truncate">{ass.title}</span>
                  <CommandShortcut>{ass.status === "submitted" ? "Done" : "Open"}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {cachedResources.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Saved Resources">
              {cachedResources.map((res, idx) => (
                <CommandItem
                  key={`${res.url}-${idx}`}
                  value={`resource ${res.title}`}
                  onSelect={() => goTo("/resources")}
                >
                  <Sparkles className="text-primary" />
                  <span className="truncate">{res.title}</span>
                  <CommandShortcut>Resource</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Switch Theme">
          {themes.map((t) => (
            <CommandItem
              key={t.id}
              value={`theme ${t.name} ${t.tagline}`}
              onSelect={() => {
                setTheme(t.id);
                onOpenChange(false);
                toast.success(`Theme switched to ${t.name}`, { description: t.tagline });
              }}
            >
              <Palette className="text-text-muted" />
              <span>{t.name}</span>
              <span className="text-xs text-text-muted">— {t.tagline}</span>
              {theme === t.id && <CommandShortcut>Active</CommandShortcut>}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

export function CommandPaletteTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-9 items-center gap-2 rounded-xl border border-border bg-surface-2/70 px-3 text-xs text-text-muted transition-colors hover:bg-surface-2 hover:text-text cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="Open command palette (Ctrl+K)"
    >
      <Search className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden sm:inline">Search pages &amp; resources...</span>
      <kbd className="hidden md:inline-flex items-center gap-0.5 rounded border border-border bg-surface px-1.5 py-0.5 font-sans text-[10px] font-semibold text-text-muted">
        Ctrl K
      </kbd>
    </button>
  );
}
