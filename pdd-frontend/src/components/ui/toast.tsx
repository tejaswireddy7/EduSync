import * as React from "react";
import { toast } from "sonner";
import { CheckCircle2, AlertTriangle, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Toaster } from "./sonner";

type ToastVariant = "info" | "success" | "warning" | "danger";

const variantStyles: Record<ToastVariant, string> = {
  info: "border-primary/30 bg-primary/10 text-text",
  success: "border-success/30 bg-success/10 text-text",
  warning: "border-warning/30 bg-warning/10 text-text",
  danger: "border-danger/30 bg-danger/10 text-text",
};

const variantIcons: Record<ToastVariant, React.ReactNode> = {
  info: <Info className="h-4 w-4 text-primary shrink-0" />,
  success: <CheckCircle2 className="h-4 w-4 text-success shrink-0" />,
  warning: <AlertTriangle className="h-4 w-4 text-warning shrink-0" />,
  danger: <XCircle className="h-4 w-4 text-danger shrink-0" />,
};

export interface ToastBannerProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: ToastVariant;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

function ToastBanner({
  variant = "info",
  title,
  description,
  action,
  className,
  ...props
}: ToastBannerProps) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-xl border px-4 py-3 shadow-sm",
        variantStyles[variant],
        className,
      )}
      {...props}
    >
      <div className="mt-0.5">{variantIcons[variant]}</div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-text">{title}</p>
        {description && <p className="mt-0.5 text-xs text-text-muted">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export { toast, Toaster, ToastBanner };
