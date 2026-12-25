import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cva, type VariantProps } from "class-variance-authority";
import { motion } from "framer-motion";

import { cn } from "@/lib/utils";
import { SPRING_TOKENS } from "@/lib/motion";
import { usePreferences } from "@/lib/preferences";

interface TabsMotionContextValue {
  tabsId: string;
  activeValue?: string;
  variant: "default" | "underline";
}

const TabsMotionContext = React.createContext<TabsMotionContextValue>({
  tabsId: "tabs",
  activeValue: undefined,
  variant: "default",
});

const TabsListVariantContext = React.createContext<"default" | "underline">("default");

const Tabs = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Root> & {
    variant?: "default" | "underline";
  }
>(({ value, defaultValue, onValueChange, variant = "default", ...props }, ref) => {
  const tabsId = React.useId();
  const [internalValue, setInternalValue] = React.useState<string | undefined>(defaultValue);
  const activeValue = value !== undefined ? value : internalValue;

  const handleValueChange = React.useCallback(
    (next: string) => {
      if (value === undefined) {
        setInternalValue(next);
      }
      onValueChange?.(next);
    },
    [value, onValueChange],
  );

  return (
    <TabsMotionContext.Provider value={{ tabsId, activeValue, variant }}>
      <TabsPrimitive.Root
        ref={ref}
        value={value}
        defaultValue={defaultValue}
        onValueChange={handleValueChange}
        {...props}
      />
    </TabsMotionContext.Provider>
  );
});
Tabs.displayName = TabsPrimitive.Root.displayName;

const tabsListVariants = cva("inline-flex items-center justify-start relative", {
  variants: {
    variant: {
      default: "h-10 rounded-xl bg-surface-2 p-1 text-text-muted border border-border",
      underline:
        "h-10 gap-1 border-b border-border bg-transparent p-0 text-text-muted w-full rounded-none",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

const tabsTriggerVariants = cva(
  "relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "rounded-lg px-3 py-1.5 data-[state=active]:text-text",
        underline: "rounded-none px-3.5 py-2 -mb-px data-[state=active]:text-primary",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> &
    VariantProps<typeof tabsListVariants>
>(({ className, variant = "default", ...props }, ref) => (
  <TabsListVariantContext.Provider value={variant ?? "default"}>
    <TabsPrimitive.List
      ref={ref}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  </TabsListVariantContext.Provider>
));
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> &
    VariantProps<typeof tabsTriggerVariants>
>(({ className, variant, value, children, ...props }, ref) => {
  const { tabsId, activeValue } = React.useContext(TabsMotionContext);
  const listVariant = React.useContext(TabsListVariantContext);
  const effectiveVariant = variant ?? listVariant ?? "default";
  const isActive = activeValue !== undefined && activeValue === value;

  let prefersReduced = false;
  try {
    // Safe fallback if rendered outside PreferencesProvider in isolated tests
    prefersReduced = usePreferences().prefersReducedMotion;
  } catch {
    prefersReduced = false;
  }

  return (
    <TabsPrimitive.Trigger
      ref={ref}
      value={value}
      className={cn(tabsTriggerVariants({ variant: effectiveVariant }), className)}
      {...props}
    >
      {isActive && effectiveVariant === "default" && (
        <motion.span
          layoutId={`tabs-pill-${tabsId}`}
          transition={prefersReduced ? { duration: 0.12 } : SPRING_TOKENS.snappy}
          className="absolute inset-0 rounded-lg bg-surface shadow-xs border border-border/60"
        />
      )}
      {isActive && effectiveVariant === "underline" && (
        <motion.span
          layoutId={`tabs-underline-${tabsId}`}
          transition={prefersReduced ? { duration: 0.12 } : SPRING_TOKENS.snappy}
          className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-primary"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-1.5">{children}</span>
    </TabsPrimitive.Trigger>
  );
});
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-3 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent };
