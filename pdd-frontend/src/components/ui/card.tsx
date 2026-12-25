import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { motion, useMotionValue, useSpring } from "framer-motion";

import { cn } from "@/lib/utils";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";

const cardVariants = cva(
  "rounded-xl border border-border text-text transition-shadow duration-150",
  {
    variants: {
      variant: {
        default: "bg-surface shadow-sm",
        elevated: "bg-surface shadow-md",
        interactive:
          "bg-surface shadow-sm hover:shadow-md hover:border-primary/40 cursor-pointer",
        surface2: "bg-surface-2 shadow-none",
        outline: "bg-transparent shadow-none",
      },
      padding: {
        none: "",
        sm: "p-4",
        default: "p-5",
        lg: "p-6",
      },
    },
    defaultVariants: {
      variant: "default",
      padding: "none",
    },
  },
);

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  tilt?: boolean;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  (
    {
      className,
      variant,
      padding,
      tilt = false,
      onPointerMove,
      onPointerLeave,
      style,
      ...props
    },
    ref,
  ) => {
    let prefersReduced = false;
    try {
      prefersReduced = usePreferences().prefersReducedMotion;
    } catch {
      prefersReduced = false;
    }

    const rotateX = useMotionValue(0);
    const rotateY = useMotionValue(0);
    const smoothRotateX = useSpring(rotateX, SPRING_TOKENS.snappy);
    const smoothRotateY = useSpring(rotateY, SPRING_TOKENS.snappy);

    const isInteractive = variant === "interactive";

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (tilt && !prefersReduced && e.pointerType === "mouse") {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        rotateX.set(-py * 5);
        rotateY.set(px * 5);
      }
      onPointerMove?.(e);
    };

    const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
      if (tilt) {
        rotateX.set(0);
        rotateY.set(0);
      }
      onPointerLeave?.(e);
    };

    if (!isInteractive && !tilt) {
      return (
        <div
          ref={ref}
          style={style}
          className={cn(cardVariants({ variant, padding, className }))}
          {...props}
        />
      );
    }

    return (
      <motion.div
        ref={ref}
        style={{
          ...(tilt && !prefersReduced
            ? {
                rotateX: smoothRotateX,
                rotateY: smoothRotateY,
                transformPerspective: 900,
              }
            : {}),
          ...style,
        }}
        whileHover={isInteractive && !prefersReduced ? { y: -3 } : undefined}
        whileTap={isInteractive && !prefersReduced ? { scale: 0.99 } : undefined}
        transition={SPRING_TOKENS.snappy}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className={cn(cardVariants({ variant, padding, className }))}
        {...(props as any)}
      />
    );
  },
);
Card.displayName = "Card";

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("flex flex-col space-y-1.5 p-5", className)} {...props} />
  ),
);
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn(
        "font-display text-base font-semibold leading-snug tracking-tight text-text",
        className,
      )}
      {...props}
    />
  ),
);
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn("text-sm text-text-muted leading-relaxed", className)} {...props} />
));
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("p-5 pt-0", className)} {...props} />
  ),
);
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("flex items-center p-5 pt-0", className)} {...props} />
  ),
);
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent, cardVariants };
