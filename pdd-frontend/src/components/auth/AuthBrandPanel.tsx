import React from "react";
import { motion } from "framer-motion";
import logo from "@/assets/logo.png";
import { usePreferences } from "@/lib/preferences";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

const PATHWAY_POINTS = [
  "Lessons that adjust to what you already know.",
  "Assessments that become verified skills.",
  "A shareable profile with your projects and results.",
] as const;

export function AuthBrandPanel() {
  const { theme } = useTheme();
  const { prefersReducedMotion } = usePreferences();
  const isContrast = theme === "contrast";
  const isMidnight = theme === "midnight";
  const skipMotion = prefersReducedMotion || isContrast;

  const panelStyle: React.CSSProperties = {
    backgroundColor: "var(--surface-paper)",
    backgroundImage:
      isMidnight || isContrast
        ? "none"
        : "radial-gradient(var(--paper-dot) 1px, transparent 1px)",
    backgroundSize: "18px 18px",
  };

  return (
    <section
      aria-label="EduSync overview"
      style={panelStyle}
      className={cn(
        "relative flex flex-col justify-between overflow-hidden rounded-[16px] border px-4 py-3.5 sm:px-6 sm:py-5 lg:px-10 lg:py-9",
        isContrast ? "border-2 border-border" : "border-border",
      )}
    >
      {/* Top Row: Logo & Student pathway label */}
      <div className="flex items-center gap-3">
        <img
          src={typeof logo === "string" ? logo : (logo as any).uri || "/logo.png"}
          alt="EduSync logo"
          className="h-8 w-8 sm:h-9 sm:w-9 rounded-[10px] object-contain bg-surface border border-border shrink-0"
        />
        <div className="min-w-0">
          <span className="font-sans text-sm sm:text-base font-bold tracking-tight text-text block leading-none">
            EduSync
          </span>
          <span className="text-[11px] font-medium text-text-muted">
            Student pathway
          </span>
        </div>
      </div>

      {/* Main Typographic Focal Point + SVG Proof-of-Work Illustration */}
      <div className="my-2.5 lg:my-auto space-y-4 lg:py-5">
        <div className="space-y-2.5">
          <h1
            className="font-serif font-semibold tracking-[-0.025em] text-text text-2xl sm:text-3xl lg:text-[3rem] leading-[1.08]"
          >
            <motion.span
              className="block"
              initial={skipMotion ? false : { opacity: 0.01, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              Prove what you
            </motion.span>
            <motion.span
              className="inline-block"
              initial={skipMotion ? false : { opacity: 0.01, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="relative inline-block">
                <span className="relative z-10">know</span>
                {!isContrast && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 124 18"
                    fill="none"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute -bottom-1 left-0 h-3 w-full z-0"
                  >
                    <motion.path
                      d="M3 12.5C28 7.5 82 5.5 121 10.5"
                      stroke="var(--auth-highlight)"
                      strokeWidth="7"
                      strokeLinecap="round"
                      initial={skipMotion ? { pathLength: 1 } : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.42, delay: 0.28, ease: "easeOut" }}
                    />
                  </svg>
                )}
              </span>
              .
            </motion.span>
          </h1>

          <p className="hidden sm:block max-w-md text-xs lg:text-[15px] text-text-muted leading-relaxed">
            Learn at your level, pass real assessments, and turn the results into a profile employers can check.
          </p>
        </div>

        {/* Custom Proof-of-Work Winding Path + Stamp SVG (Desktop only, hidden in Contrast) */}
        {!isContrast && (
          <div
            aria-hidden="true"
            className="hidden lg:block py-2 max-w-md"
          >
            <svg
              viewBox="0 0 420 122"
              fill="none"
              className="w-full h-auto overflow-visible"
            >
              {/* Winding dotted notebook path */}
              <path
                d="M 38 78 C 96 78, 128 36, 198 44 C 266 52, 294 84, 376 38"
                stroke="var(--border)"
                strokeWidth="2.5"
                strokeDasharray="5 6"
                strokeLinecap="round"
              />

              {/* Subtle animated trace overlay drawing once */}
              <motion.path
                d="M 38 78 C 96 78, 128 36, 198 44 C 266 52, 294 84, 376 38"
                stroke="var(--auth-primary)"
                strokeWidth="2"
                strokeDasharray="5 6"
                strokeLinecap="round"
                initial={skipMotion ? { pathLength: 1, opacity: 0.7 } : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 0.7 }}
                transition={{ duration: 0.65, delay: 0.42, ease: "easeOut" }}
              />

              {/* Node 1: Learn */}
              <motion.g
                initial={skipMotion ? { opacity: 1, scale: 1 } : { opacity: 0.35, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.24, delay: 0.5 }}
                style={{ transformOrigin: "38px 78px" }}
              >
                <circle
                  cx="38"
                  cy="78"
                  r="10"
                  fill="var(--surface)"
                  stroke="var(--auth-primary)"
                  strokeWidth="2.5"
                />
                <circle cx="38" cy="78" r="4" fill="var(--auth-primary)" />
                <text
                  x="38"
                  y="104"
                  textAnchor="middle"
                  fill="var(--text)"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="var(--font-sans)"
                >
                  Learn
                </text>
              </motion.g>

              {/* Node 2: Prove */}
              <motion.g
                initial={skipMotion ? { opacity: 1, scale: 1 } : { opacity: 0.35, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.24, delay: 0.72 }}
                style={{ transformOrigin: "198px 44px" }}
              >
                <circle
                  cx="198"
                  cy="44"
                  r="11"
                  fill="var(--surface)"
                  stroke="var(--auth-primary)"
                  strokeWidth="2.5"
                />
                <circle cx="198" cy="44" r="4.5" fill="var(--auth-highlight)" />
                <text
                  x="198"
                  y="73"
                  textAnchor="middle"
                  fill="var(--text)"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="var(--font-sans)"
                >
                  Prove
                </text>
              </motion.g>

              {/* Rubber Stamp Seal ("VERIFIED") next to Prove */}
              <motion.g
                initial={
                  skipMotion
                    ? { opacity: 1, scale: 1, rotate: -7 }
                    : { opacity: 0.01, scale: 1.28, rotate: -13 }
                }
                animate={{ opacity: 1, scale: 1, rotate: -7 }}
                transition={{ duration: 0.3, delay: 1.12, ease: [0.22, 1, 0.36, 1] }}
                style={{ transformOrigin: "234px 20px" }}
              >
                <rect
                  x="196"
                  y="6"
                  width="76"
                  height="24"
                  rx="4"
                  fill="var(--surface)"
                  stroke="var(--auth-primary)"
                  strokeWidth="1.75"
                />
                <rect
                  x="199"
                  y="9"
                  width="70"
                  height="18"
                  rx="2.5"
                  stroke="var(--auth-primary)"
                  strokeWidth="0.8"
                  strokeDasharray="2 2"
                />
                <text
                  x="234"
                  y="21.5"
                  textAnchor="middle"
                  fill="var(--auth-primary)"
                  fontSize="9.5"
                  fontWeight="700"
                  letterSpacing="1.6"
                  fontFamily="var(--font-sans)"
                >
                  VERIFIED
                </text>
              </motion.g>

              {/* Node 3: Hired */}
              <motion.g
                initial={skipMotion ? { opacity: 1, scale: 1 } : { opacity: 0.35, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.24, delay: 0.92 }}
                style={{ transformOrigin: "376px 38px" }}
              >
                <circle
                  cx="376"
                  cy="38"
                  r="11"
                  fill="var(--auth-primary)"
                  stroke="var(--auth-primary)"
                  strokeWidth="2.5"
                />
                <path
                  d="M 371.5 38 L 374.8 41.2 L 381 34.8"
                  stroke="var(--auth-primary-foreground)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <text
                  x="376"
                  y="66"
                  textAnchor="middle"
                  fill="var(--text)"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="var(--font-sans)"
                >
                  Hired
                </text>
              </motion.g>
            </svg>
          </div>
        )}

        {/* Single Static Three-Line List (no carousel, no dots) */}
        <ol className="hidden lg:space-y-2.5 lg:block border-t border-border pt-4 max-w-md">
          {PATHWAY_POINTS.map((line, index) => (
            <li
              key={line}
              className="flex items-baseline gap-3 text-sm text-text"
            >
              <span className="font-serif text-xs font-semibold tabular-nums text-[var(--auth-primary)] shrink-0">
                0{index + 1}.
              </span>
              <span className="text-text-muted leading-snug">{line}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Bottom: Honest capability footer note */}
      <p className="hidden lg:block text-xs text-text-muted border-t border-border/70 pt-3">
        Built for students moving from coursework to interviews.
      </p>
    </section>
  );
}
