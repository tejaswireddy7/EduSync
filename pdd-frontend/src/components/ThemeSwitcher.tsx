import React from "react";
import { Check, ChevronDown, Palette } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { ThemeDefinition, ThemeId } from "@/lib/tokens";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";

function ThemeSwatchPreview({ themeDef }: { themeDef: ThemeDefinition }) {
  const { background, surface, primary, accent, border } = themeDef.colors;
  return (
    <span
      aria-hidden="true"
      className="relative flex h-7 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border p-1"
      style={{ backgroundColor: background, borderColor: border }}
    >
      <span
        className="flex h-full w-full items-center justify-between rounded-[4px] px-1"
        style={{ backgroundColor: surface }}
      >
        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: primary }} />
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
      </span>
    </span>
  );
}

export interface ThemeSwitcherProps {
  compact?: boolean;
  className?: string;
}

export function ThemeSwitcher({ compact = false, className }: ThemeSwitcherProps) {
  const { theme, themeDef, themes, setTheme } = useTheme();

  const handleSelect = (nextId: ThemeId) => {
    if (nextId === theme) return;
    setTheme(nextId);
    const nextDef = themes.find((t) => t.id === nextId);
    if (nextDef) {
      toast.success(`Theme switched to ${nextDef.name}`, {
        description: nextDef.tagline,
        duration: 2000,
      });
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size={compact ? "sm" : "default"}
          className={cn(
            "gap-2 rounded-xl border-border bg-surface text-text hover:bg-surface-2",
            compact ? "h-9 px-2.5" : "h-9 px-3",
            className,
          )}
          aria-label={`Switch theme (current: ${themeDef.name})`}
        >
          <span
            aria-hidden="true"
            className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-border"
            style={{ backgroundColor: themeDef.colors.primary }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: themeDef.colors.accent }}
            />
          </span>
          {!compact && (
            <span className="hidden sm:inline text-xs font-semibold text-text">
              {themeDef.name}
            </span>
          )}
          <Palette className="h-3.5 w-3.5 text-text-muted sm:hidden" />
          <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-72 p-2">
        <DropdownMenuLabel className="flex items-center justify-between px-2 py-1.5">
          <span className="font-display text-xs font-bold uppercase tracking-wider text-text-muted">
            Appearance Theme
          </span>
          <span className="text-[11px] font-medium text-text-muted">5 modes</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="space-y-1 pt-1" role="radiogroup" aria-label="Select theme">
          {themes.map((item) => {
            const active = item.id === theme;
            return (
              <DropdownMenuItem
                key={item.id}
                role="menuitemradio"
                aria-checked={active}
                onSelect={() => handleSelect(item.id)}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors",
                  active
                    ? "bg-primary/10 text-text ring-1 ring-primary/30"
                    : "hover:bg-surface-2",
                )}
              >
                <ThemeSwatchPreview themeDef={item} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-text">{item.name}</span>
                    {item.isHighContrast && (
                      <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                        AAA
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-text-muted">{item.tagline}</p>
                </div>
                {active && (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
