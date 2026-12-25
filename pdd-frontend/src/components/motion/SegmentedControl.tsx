import React, { useId } from "react";
import { motion } from "framer-motion";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface SegmentedControlProps<T extends string = string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onValueChange: (value: T) => void;
  size?: "sm" | "default";
  className?: string;
  "aria-label"?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onValueChange,
  size = "default",
  className,
  "aria-label": ariaLabel = "Segmented options",
}: SegmentedControlProps<T>) {
  const pillId = useId();
  const { prefersReducedMotion, haptic } = usePreferences();

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const enabledOptions = options.filter((o) => !o.disabled);
    if (enabledOptions.length === 0) return;

    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      nextIdx = (idx + 1) % options.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      nextIdx = (idx - 1 + options.length) % options.length;
    }

    if (nextIdx >= 0) {
      const target = options[nextIdx];
      if (target && !target.disabled) {
        haptic("tap");
        onValueChange(target.value);
      }
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center gap-1 rounded-xl border border-border bg-surface-2 p-1",
        className,
      )}
    >
      {options.map((opt, idx) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={opt.disabled}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onClick={() => {
              if (!active) {
                haptic("tap");
                onValueChange(opt.value);
              }
            }}
            className={cn(
              "relative inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 disabled:cursor-not-allowed",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm",
              active ? "text-text" : "text-text-muted hover:text-text",
            )}
          >
            {active && (
              <motion.span
                layoutId={`seg-pill-${pillId}`}
                transition={prefersReducedMotion ? { duration: 0.12 } : SPRING_TOKENS.snappy}
                className="absolute inset-0 rounded-lg bg-surface shadow-xs border border-border/60"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {opt.icon}
              <span>{opt.label}</span>
              {opt.badge !== undefined && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                    active
                      ? "bg-primary/15 text-primary"
                      : "bg-surface text-text-muted",
                  )}
                >
                  {opt.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
