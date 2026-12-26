import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  PatchCheckFill,
  PeopleFill,
  Signpost2,
} from "react-bootstrap-icons";
import logo from "@/assets/logo.png";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ProgressRing } from "@/components/ui/progress";

const HIGHLIGHTS = [
  {
    id: "adaptive",
    title: "Adaptive pathways",
    description: "Lessons that adjust to your level.",
    Icon: Signpost2,
  },
  {
    id: "verified",
    title: "Verified skills",
    description: "Turn assessment results into proof of skill.",
    Icon: PatchCheckFill,
  },
  {
    id: "together",
    title: "Study together",
    description: "Find peers, share progress, grow faster.",
    Icon: PeopleFill,
  },
] as const;

export function AuthBrandPanel() {
  const { theme } = useTheme();
  const { prefersReducedMotion } = usePreferences();
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      setActiveIdx((i) => (i + 1) % HIGHLIGHTS.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, [paused]);

  const isContrast = theme === "contrast";
  const currentHighlight = HIGHLIGHTS[activeIdx];
  const HighlightIcon = currentHighlight.Icon;

  const panelStyle: React.CSSProperties = isContrast
    ? {
        backgroundColor: "var(--surface)",
        borderColor: "var(--border)",
      }
    : {
        background:
          "linear-gradient(145deg, color-mix(in srgb, var(--primary) 16%, var(--surface)), color-mix(in srgb, var(--accent) 12%, var(--surface)) 52%, var(--surface-2))",
      };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || isContrast) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setParallax({ x: nx * 16, y: ny * 14 });
  };

  return (
    <section
      aria-label="EduSync overview"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      style={panelStyle}
      className={cn(
        "relative flex flex-col justify-between overflow-hidden rounded-[24px] lg:rounded-[28px] border border-border p-4 sm:p-6 lg:p-10",
        isContrast ? "border-2" : "",
      )}
    >
      {/* Animated token mesh & subtle floating shapes (disabled in Contrast / reduced-motion) */}
      {!prefersReducedMotion && !isContrast && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <motion.div
            animate={{
              x: parallax.x,
              y: parallax.y,
            }}
            transition={{ type: "spring", stiffness: 90, damping: 24 }}
            className="absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-35 blur-3xl"
            style={{ background: "var(--primary)" }}
          />
          <motion.div
            animate={{
              x: -parallax.x * 0.8,
              y: -parallax.y * 0.8,
            }}
            transition={{ type: "spring", stiffness: 90, damping: 24 }}
            className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full opacity-25 blur-3xl"
            style={{ background: "var(--accent)" }}
          />
        </div>
      )}

      {/* Top Row: Logo & Wordmark */}
      <div className="relative z-10 flex items-center gap-3">
        <img
          src={typeof logo === "string" ? logo : (logo as any).uri || "/logo.png"}
          alt="EduSync logo"
          className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl object-contain bg-surface border border-border shadow-xs shrink-0"
        />
        <div className="min-w-0">
          <span className="font-display text-lg font-extrabold tracking-tight text-text block leading-none">
            EduSync
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            Career Learning Platform
          </span>
        </div>
      </div>

      {/* Middle: Headline + Rotating Highlights + Decorative Preview Card */}
      <div className="relative z-10 my-3 lg:my-auto space-y-5 lg:py-6">
        <div className="space-y-2 lg:space-y-3">
          <h1 className="font-display text-xl sm:text-2xl lg:text-4xl font-extrabold tracking-tight text-text leading-[1.15]">
            Learn smarter. Get hired faster.
          </h1>
          <p className="hidden sm:block max-w-md text-xs lg:text-base text-text-muted leading-relaxed">
            Adaptive learning, verified skills, and a portfolio recruiters can trust.
          </p>
        </div>

        {/* Desktop Rotating Product Highlights Showcase (3 items, pause on hover/focus) */}
        <div
          className="hidden lg:block rounded-2xl border border-border bg-surface/90 p-5 shadow-sm backdrop-blur space-y-4"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <div className="min-h-[68px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentHighlight.id}
                initial={prefersReducedMotion ? { opacity: 0.01 } : { opacity: 0.01, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="flex items-start gap-3.5"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/14 text-primary border border-primary/25">
                  <HighlightIcon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display text-base font-bold text-text">
                    {currentHighlight.title}
                  </h2>
                  <p className="text-sm text-text-muted">{currentHighlight.description}</p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-2" role="tablist" aria-label="Product highlights">
            {HIGHLIGHTS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={idx === activeIdx}
                aria-label={`Show highlight: ${item.title}`}
                onClick={() => setActiveIdx(idx)}
                className={cn(
                  "h-2 rounded-full transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  idx === activeIdx ? "w-7 bg-primary" : "w-2 bg-border hover:bg-text-muted",
                )}
              />
            ))}
          </div>
        </div>

        {/* Decorative Mock Skill Preview Card (hidden on mobile, aria-hidden) */}
        <motion.div
          aria-hidden="true"
          animate={
            prefersReducedMotion || isContrast
              ? undefined
              : { y: [0, -5, 0] }
          }
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          className="hidden xl:flex items-center justify-between gap-4 rounded-2xl border border-border bg-surface/95 p-4 shadow-md max-w-sm"
        >
          <div className="flex items-center gap-3">
            <ProgressRing value={78} size={52} strokeWidth={5} />
            <div>
              <p className="font-display text-xs font-bold text-text">
                Frontend Pathway
              </p>
              <p className="text-[11px] text-text-muted">Verified Assessment Progress</p>
            </div>
          </div>
          <Badge variant="success" size="sm">
            <PatchCheckFill className="h-3 w-3" />
            Verified Skill
          </Badge>
        </motion.div>
      </div>

      {/* Bottom: Honest capability note on desktop */}
      <div className="relative z-10 hidden lg:flex items-center gap-2 text-xs font-medium text-text-muted">
        <PatchCheckFill className="h-3.5 w-3.5 text-primary shrink-0" aria-hidden="true" />
        <span>Built for students transitioning from coursework into interviews.</span>
      </div>
    </section>
  );
}
