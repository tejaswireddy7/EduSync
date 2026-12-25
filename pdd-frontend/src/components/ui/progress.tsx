import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cva, type VariantProps } from "class-variance-authority";
import { motion } from "framer-motion";

import { cn } from "@/lib/utils";
import { SPRING_TOKENS } from "@/lib/motion";
import { AnimatedNumber } from "@/components/motion/AnimatedNumber";

const progressRootVariants = cva(
  "relative w-full overflow-hidden rounded-full bg-surface-2 border border-border/60",
  {
    variants: {
      size: {
        sm: "h-1.5",
        md: "h-2.5",
        lg: "h-3.5",
      },
    },
    defaultVariants: {
      size: "md",
    },
  },
);

const progressIndicatorVariants = cva("h-full w-full origin-left rounded-full", {
  variants: {
    variant: {
      default: "bg-primary",
      accent: "bg-accent",
      success: "bg-success",
      warning: "bg-warning",
      danger: "bg-danger",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

export interface ProgressProps
  extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root>,
    VariantProps<typeof progressRootVariants>,
    VariantProps<typeof progressIndicatorVariants> {}

const Progress = React.forwardRef<React.ElementRef<typeof ProgressPrimitive.Root>, ProgressProps>(
  ({ className, value, size, variant, ...props }, ref) => {
    const clamped = Math.max(0, Math.min(100, value ?? 0));
    return (
      <ProgressPrimitive.Root
        ref={ref}
        value={clamped}
        className={cn(progressRootVariants({ size }), className)}
        {...props}
      >
        <ProgressPrimitive.Indicator asChild>
          <motion.div
            className={cn(progressIndicatorVariants({ variant }))}
            initial={false}
            animate={{ scaleX: clamped / 100 }}
            transition={SPRING_TOKENS.smooth}
          />
        </ProgressPrimitive.Indicator>
      </ProgressPrimitive.Root>
    );
  },
);
Progress.displayName = ProgressPrimitive.Root.displayName;

export interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  label?: string;
  showValue?: boolean;
}

function ProgressRing({
  value,
  size = 64,
  strokeWidth = 6,
  className,
  label,
  showValue = true,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={cn("relative inline-flex items-center justify-center", className)}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || `${clamped}% complete`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-surface-2)"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: offset }}
          transition={SPRING_TOKENS.smooth}
        />
      </svg>
      {showValue && (
        <span className="absolute text-xs font-bold text-text tabular-nums">
          <AnimatedNumber value={Math.round(clamped)} suffix="%" />
        </span>
      )}
    </div>
  );
}

export { Progress, ProgressRing };
