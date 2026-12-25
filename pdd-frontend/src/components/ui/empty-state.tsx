import * as React from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, ButtonProps } from "./button";

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
  variant?: ButtonProps["variant"];
  icon?: React.ReactNode;
}

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  primaryAction?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  compact?: boolean;
}

function EmptyState({
  icon,
  title,
  description,
  primaryAction,
  secondaryAction,
  compact = false,
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-border bg-surface/60",
        compact ? "px-5 py-8" : "px-6 py-12",
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          "mb-3 flex items-center justify-center rounded-2xl bg-primary/10 text-primary",
          compact ? "h-11 w-11" : "h-14 w-14",
        )}
      >
        {icon || <Inbox className={compact ? "h-5 w-5" : "h-6 w-6"} />}
      </div>
      <h3 className={cn("font-display font-semibold text-text", compact ? "text-base" : "text-lg")}>
        {title}
      </h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-text-muted leading-relaxed">{description}</p>
      )}
      {(primaryAction || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {primaryAction && (
            <Button
              variant={primaryAction.variant || "default"}
              size={compact ? "sm" : "default"}
              onClick={primaryAction.onClick}
            >
              {primaryAction.icon}
              {primaryAction.label}
            </Button>
          )}
          {secondaryAction && (
            <Button
              variant={secondaryAction.variant || "outline"}
              size={compact ? "sm" : "default"}
              onClick={secondaryAction.onClick}
            >
              {secondaryAction.icon}
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export { EmptyState };
