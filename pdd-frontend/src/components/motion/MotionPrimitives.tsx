import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DURATION_TOKENS, MOTION_TIMINGS, SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";
import { cn } from "@/lib/utils";

const listContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: MOTION_TIMINGS.staggerDelay,
      delayChildren: 0.02,
    },
  },
};

const listItemVariants = {
  hidden: { opacity: 0, y: 12, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: SPRING_TOKENS.smooth,
  },
};

const reducedItemVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: MOTION_TIMINGS.reducedFade },
};

export interface StaggerListProps {
  children: React.ReactNode;
  className?: string;
}

export function StaggerList({ children, className }: StaggerListProps) {
  const { motionDisabled } = usePreferences();
  if (motionDisabled) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      variants={listContainerVariants}
      initial="hidden"
      animate="visible"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface StaggerItemProps {
  children: React.ReactNode;
  className?: string;
  layout?: boolean;
}

export function StaggerItem({ children, className, layout = true }: StaggerItemProps) {
  const { prefersReducedMotion, motionDisabled } = usePreferences();
  if (motionDisabled) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      layout={layout && !prefersReducedMotion}
      variants={prefersReducedMotion ? reducedItemVariants : listItemVariants}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export interface SkeletonCrossfadeProps {
  loading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Smoothly crossfades from skeleton placeholder to loaded content without layout jump.
 */
export function SkeletonCrossfade({
  loading,
  skeleton,
  children,
  className,
}: SkeletonCrossfadeProps) {
  const { motionDisabled } = usePreferences();

  if (motionDisabled) {
    return <div className={className}>{loading ? skeleton : children}</div>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {loading ? (
        <motion.div
          key="skeleton"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: DURATION_TOKENS.fast }}
          className={className}
        >
          {skeleton}
        </motion.div>
      ) : (
        <motion.div
          key="content"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={SPRING_TOKENS.smooth}
          className={cn(className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export interface ChartRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

/**
 * Animates chart containers into view cleanly on first render/scroll.
 */
export function ChartReveal({ children, className, delay = 0 }: ChartRevealProps) {
  const { prefersReducedMotion, motionDisabled } = usePreferences();
  if (motionDisabled) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
      whileInView={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={
        prefersReducedMotion
          ? MOTION_TIMINGS.reducedFade
          : { ...SPRING_TOKENS.smooth, delay }
      }
      className={className}
    >
      {children}
    </motion.div>
  );
}
