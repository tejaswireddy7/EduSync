import React, { useEffect, useRef } from "react";
import { AnimatePresence, LayoutGroup, motion, type Variants } from "framer-motion";
import { MOTION_TIMINGS, SPRING_TOKENS, getRouteDirection } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";

const slideVariants: Variants = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? 28 : -28,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? -24 : 24,
  }),
};

const reducedVariants: Variants = {
  enter: { opacity: 0 },
  center: { opacity: 1 },
  exit: { opacity: 0 },
};

export interface PageTransitionProps {
  routeKey: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Direction-aware route transition:
 * - Forward navigation slides left; backward navigation slides right.
 * - Uses transform + opacity only for 60fps.
 * - Collapses to a simple fade when reduced motion is enabled.
 */
export function PageTransition({ routeKey, children, className }: PageTransitionProps) {
  const { prefersReducedMotion, motionDisabled } = usePreferences();
  const prevRouteRef = useRef<string>(routeKey);
  const directionRef = useRef<1 | -1>(1);

  if (prevRouteRef.current !== routeKey) {
    directionRef.current = getRouteDirection(prevRouteRef.current, routeKey);
  }

  useEffect(() => {
    prevRouteRef.current = routeKey;
  }, [routeKey]);

  if (motionDisabled) {
    return <div className={cn("min-h-full", className)}>{children}</div>;
  }

  const direction = directionRef.current;

  return (
    <LayoutGroup>
      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <motion.div
          key={routeKey}
          custom={direction}
          variants={prefersReducedMotion ? reducedVariants : slideVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={
            prefersReducedMotion ? MOTION_TIMINGS.reducedFade : SPRING_TOKENS.smooth
          }
          className={cn("min-h-full will-change-transform", className)}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </LayoutGroup>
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
      transition={SPRING_TOKENS.smooth}
      className={className}
    >
      {children}
    </motion.div>
  );
}
