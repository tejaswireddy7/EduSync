import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import { Check, Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { DURATION_TOKENS, SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-sm hover:brightness-110",
        secondary:
          "bg-surface-2 text-text border border-border shadow-xs hover:bg-surface-2/80",
        accent: "bg-accent text-accent-foreground shadow-sm hover:brightness-110",
        outline: "border border-border bg-surface text-text shadow-xs hover:bg-surface-2",
        ghost: "text-text-muted hover:bg-surface-2 hover:text-text",
        destructive: "bg-danger text-danger-foreground shadow-xs hover:brightness-110",
        success: "bg-success text-success-foreground shadow-xs hover:brightness-110",
        link: "text-primary underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        xs: "h-7 rounded-md px-2.5 text-xs",
        sm: "h-8 rounded-md px-3 text-xs",
        default: "h-10 px-4 py-2",
        lg: "h-11 rounded-xl px-6 text-base",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8 rounded-md",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export type ButtonStatus = "idle" | "loading" | "success";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  status?: ButtonStatus;
  successLabel?: string;
  magnetic?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      asChild = false,
      loading = false,
      status,
      successLabel = "Done",
      magnetic = false,
      disabled,
      children,
      onClick,
      onPointerMove,
      onPointerLeave,
      ...props
    },
    ref,
  ) => {
    let prefersReduced = false;
    let haptic: (p: "tap" | "success" | "error" | "celebrate") => void = () => {};
    try {
      const p = usePreferences();
      prefersReduced = p.prefersReducedMotion;
      haptic = p.haptic;
    } catch {
      // Safe fallback outside provider
    }

    const effectiveStatus: ButtonStatus = status ?? (loading ? "loading" : "idle");

    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const springX = useSpring(x, SPRING_TOKENS.snappy);
    const springY = useSpring(y, SPRING_TOKENS.snappy);

    React.useEffect(() => {
      if (effectiveStatus === "success") {
        haptic("success");
      }
    }, [effectiveStatus, haptic]);

    const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
      if (magnetic && !prefersReduced && e.pointerType === "mouse" && !disabled) {
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = (e.clientX - rect.left - rect.width / 2) / (rect.width / 2);
        const relY = (e.clientY - rect.top - rect.height / 2) / (rect.height / 2);
        x.set(relX * 4);
        y.set(relY * 4);
      }
      onPointerMove?.(e);
    };

    const handlePointerLeave = (e: React.PointerEvent<HTMLButtonElement>) => {
      if (magnetic) {
        x.set(0);
        y.set(0);
      }
      onPointerLeave?.(e);
    };

    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (!disabled && effectiveStatus !== "loading") {
        haptic("tap");
      }
      onClick?.(e);
    };

    if (asChild) {
      return (
        <Slot
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref}
          onClick={handleClick as any}
          {...props}
        >
          {children}
        </Slot>
      );
    }

    const content =
      status === undefined && !loading ? (
        children
      ) : (
        <AnimatePresence mode="popLayout" initial={false}>
          {effectiveStatus === "loading" ? (
            <motion.span
              key="loading"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: DURATION_TOKENS.fast }}
              className="inline-flex items-center gap-2"
            >
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Working...</span>
            </motion.span>
          ) : effectiveStatus === "success" ? (
            <motion.span
              key="success"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={SPRING_TOKENS.bouncy}
              className="inline-flex items-center gap-1.5"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{successLabel}</span>
            </motion.span>
          ) : (
            <motion.span
              key="idle"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: DURATION_TOKENS.fast }}
              className="inline-flex items-center gap-2"
            >
              {children}
            </motion.span>
          )}
        </AnimatePresence>
      );

    return (
      <motion.button
        ref={ref}
        style={magnetic && !prefersReduced ? { x: springX, y: springY } : undefined}
        whileTap={disabled || prefersReduced ? undefined : { scale: 0.97 }}
        transition={SPRING_TOKENS.snappy}
        className={cn(buttonVariants({ variant, size, className }))}
        disabled={disabled || effectiveStatus === "loading"}
        aria-busy={effectiveStatus === "loading" || undefined}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        {...(props as any)}
      >
        {content}
      </motion.button>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
