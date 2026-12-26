import React from "react";
import { motion } from "framer-motion";
import { usePreferences } from "@/lib/preferences";
import { useTheme } from "@/lib/theme";

const SECTIONS = ["Goals", "Interests", "Skills", "Time", "Plan"] as const;

export function PathwayProgressIllustration({
  activeSectionIndex,
}: {
  activeSectionIndex: number;
}) {
  const { prefersReducedMotion } = usePreferences();
  const { theme } = useTheme();
  const isContrast = theme === "contrast";

  if (isContrast) return null;

  return (
    <div
      aria-hidden="true"
      className="hidden sm:flex items-center gap-1.5 select-none"
    >
      <svg viewBox="0 0 180 26" fill="none" className="h-6 w-36 overflow-visible">
        <line
          x1="12"
          y1="13"
          x2="168"
          y2="13"
          stroke="var(--border)"
          strokeWidth="2"
          strokeDasharray="3 4"
        />
        <motion.line
          x1="12"
          y1="13"
          x2="168"
          y2="13"
          stroke="var(--primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          initial={false}
          animate={{
            pathLength: Math.min(1, activeSectionIndex / (SECTIONS.length - 1)),
          }}
          transition={
            prefersReducedMotion ? { duration: 0 } : { duration: 0.32, ease: "easeOut" }
          }
        />
        {SECTIONS.map((label, idx) => {
          const cx = 12 + idx * 39;
          const done = idx < activeSectionIndex;
          const active = idx === activeSectionIndex;
          return (
            <g key={label}>
              <circle
                cx={cx}
                cy="13"
                r={active ? 6 : 4.5}
                fill={done || active ? "var(--primary)" : "var(--surface)"}
                stroke={done || active ? "var(--primary)" : "var(--border)"}
                strokeWidth="2"
              />
              {done && (
                <path
                  d={`M ${cx - 2} 13 L ${cx - 0.5} 14.5 L ${cx + 2.2} 11.5`}
                  stroke="var(--primary-foreground)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function BuildingPlanIllustration() {
  const { prefersReducedMotion } = usePreferences();

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 96"
      fill="none"
      className="mx-auto h-24 w-56 overflow-visible"
    >
      <path
        d="M 24 64 C 66 20, 108 76, 152 34 C 172 16, 190 28, 198 32"
        stroke="var(--border)"
        strokeWidth="3"
        strokeDasharray="6 6"
        strokeLinecap="round"
      />
      <motion.path
        d="M 24 64 C 66 20, 108 76, 152 34 C 172 16, 190 28, 198 32"
        stroke="var(--primary)"
        strokeWidth="3.5"
        strokeLinecap="round"
        initial={prefersReducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={
          prefersReducedMotion ? { duration: 0 } : { duration: 1.8, ease: "easeInOut" }
        }
      />
      {[
        { x: 24, y: 64, delay: 0.1 },
        { x: 96, y: 48, delay: 0.65 },
        { x: 152, y: 34, delay: 1.15 },
        { x: 198, y: 32, delay: 1.55 },
      ].map((pt, i) => (
        <motion.circle
          key={i}
          cx={pt.x}
          cy={pt.y}
          r={i === 3 ? 8 : 6}
          fill={i === 3 ? "var(--success)" : "var(--surface)"}
          stroke={i === 3 ? "var(--success)" : "var(--primary)"}
          strokeWidth="3"
          initial={prefersReducedMotion ? false : { scale: 0.5, opacity: 0.2 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={prefersReducedMotion ? { duration: 0 } : { delay: pt.delay, duration: 0.3 }}
        />
      ))}
    </svg>
  );
}
