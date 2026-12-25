import React, { useEffect, useRef, useState } from "react";
import { animate } from "framer-motion";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";

export interface AnimatedNumberProps {
  value: number;
  format?: (value: number) => string;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
}

/**
 * Spring-animated numeric counter (XP, scores, streaks) that ticks smoothly
 * from its previous value to the new target.
 */
export function AnimatedNumber({
  value,
  format,
  prefix = "",
  suffix = "",
  decimals = 0,
  className,
}: AnimatedNumberProps) {
  const { prefersReducedMotion, motionDisabled } = usePreferences();
  const prevRef = useRef<number>(value);
  const [display, setDisplay] = useState<number>(value);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;

    if (motionDisabled || prefersReducedMotion || from === value) {
      setDisplay(value);
      return;
    }

    const controls = animate(from, value, {
      ...SPRING_TOKENS.smooth,
      onUpdate: (latest) => {
        setDisplay(latest);
      },
      onComplete: () => {
        setDisplay(value);
      },
    });

    return () => controls.stop();
  }, [value, prefersReducedMotion, motionDisabled]);

  const rounded =
    decimals > 0
      ? Number(display.toFixed(decimals))
      : Math.round(display);

  const formatted = format
    ? format(rounded)
    : decimals > 0
      ? rounded.toLocaleString(undefined, {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        })
      : rounded.toLocaleString();

  return (
    <span className={cn("tabular-nums", className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
