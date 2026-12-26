import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { DURATION_TOKENS, getRouteDirection } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";

export interface PageTransitionProps {
  routeKey: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Reliable, non-blocking route transition:
 * - No AnimatePresence mode="wait" and no LayoutGroup (prevents interrupted exits leaving opacity: 0).
 * - Keyed on routeKey (location.pathname) so parent state re-renders do not replay entrance animation.
 * - Entrance starts visibly (opacity 0.65, never 0) and completes within ~120ms.
 * - Includes a 400ms fail-safe that forces opacity: 1 and clears transform even if an animation stalls.
 * - Collapses to static render when prefers-reduced-motion or motion off is active.
 */
export function PageTransition({ routeKey, children, className }: PageTransitionProps) {
  const { prefersReducedMotion, motionDisabled } = usePreferences();
  const prevRouteRef = useRef<string>(routeKey);
  const directionRef = useRef<1 | -1>(1);
  const [settled, setSettled] = useState(false);

  if (prevRouteRef.current !== routeKey) {
    directionRef.current = getRouteDirection(prevRouteRef.current, routeKey);
  }

  useEffect(() => {
    prevRouteRef.current = routeKey;
    setSettled(false);
    const failSafe = window.setTimeout(() => {
      setSettled(true);
    }, 400);
    return () => window.clearTimeout(failSafe);
  }, [routeKey]);

  if (motionDisabled || prefersReducedMotion) {
    return (
      <div className={cn("min-h-full opacity-100", className)}>
        {children}
      </div>
    );
  }

  const direction = directionRef.current;

  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0.65, x: direction >= 0 ? 10 : -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: DURATION_TOKENS.fast, ease: [0.22, 1, 0.36, 1] }}
      onAnimationComplete={() => setSettled(true)}
      style={settled ? { opacity: 1, transform: "none" } : undefined}
      className={cn("min-h-full", className)}
    >
      {children}
    </motion.div>
  );
}

export interface SharedElementProps {
  id: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Shared-element container for seamless list-to-detail transitions.
 */
export function SharedElement({ id, children, className }: SharedElementProps) {
  const { prefersReducedMotion } = usePreferences();
  return (
    <motion.div
      layoutId={prefersReducedMotion ? undefined : id}
      transition={{ duration: DURATION_TOKENS.fast }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
