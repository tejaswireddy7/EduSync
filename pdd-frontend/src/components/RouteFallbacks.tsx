import React from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowCounterclockwise, CloudArrowDown, ExclamationTriangle, HouseDoor } from "react-bootstrap-icons";
import { clearChunkReloadGuard, isChunkLoadError, RequestTimeoutError } from "@/lib/route-resilience";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function RouteErrorCard({
  error,
  onReset,
}: {
  error: unknown;
  onReset?: () => void;
}) {
  const router = useRouter();
  const navigate = useNavigate();
  const isChunk = isChunkLoadError(error);
  const isTimeout = error instanceof RequestTimeoutError;

  const title = isChunk
    ? "A new version is available"
    : isTimeout
      ? "Page took too long to load"
      : "Something went wrong loading this page";

  const description = isChunk
    ? "We updated EduSync in the background. Reload once to fetch the latest view cleanly."
    : String((error as any)?.message || "An unexpected error occurred. Your session and progress are safe.");

  const handleRetry = () => {
    if (isChunk) {
      clearChunkReloadGuard();
      window.location.reload();
      return;
    }
    onReset?.();
    void router.invalidate();
  };

  return (
    <div className="mx-auto flex min-h-[55vh] max-w-lg flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-full rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-sm space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-warning/15 text-warning">
          {isChunk ? (
            <CloudArrowDown className="h-6 w-6" aria-hidden="true" />
          ) : (
            <ExclamationTriangle className="h-6 w-6" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-bold text-text">{title}</h1>
          <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
            {description}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Button onClick={handleRetry} className="rounded-xl gap-2 font-semibold">
            <ArrowCounterclockwise className="h-4 w-4" aria-hidden="true" />
            <span>{isChunk ? "Reload" : "Try again"}</span>
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              onReset?.();
              void navigate({ to: "/" });
            }}
            className="rounded-xl gap-2"
          >
            <HouseDoor className="h-4 w-4" aria-hidden="true" />
            <span>Go to Dashboard</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function RouteErrorComponent({
  error,
  reset,
}: {
  error: unknown;
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[EduSync Route Error]", error);
  }, [error]);

  return <RouteErrorCard error={error} onReset={reset} />;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: unknown;
}

export class AppErrorBoundary extends React.Component<
  {
    children: React.ReactNode;
    resetKey?: string;
    onRetry?: () => void;
  },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; resetKey?: string; onRetry?: () => void }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error("[EduSync ErrorBoundary]", error, info.componentStack);
  }

  componentDidUpdate(prevProps: { resetKey?: string }) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, error: null });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <RouteErrorCard
          error={this.state.error}
          onReset={() => {
            this.setState({ hasError: false, error: null });
            this.props.onRetry?.();
          }}
        />
      );
    }
    return this.props.children;
  }
}

export function DashboardPendingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 md:p-6">
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-56 w-full rounded-2xl" />
    </div>
  );
}

export function AssessmentsPendingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 md:p-6">
      <Skeleton className="h-36 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export function ResourcesPendingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 md:p-6">
      <Skeleton className="h-14 w-full max-w-2xl rounded-2xl" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Skeleton className="hidden lg:block lg:col-span-3 h-[420px] rounded-2xl" />
        <div className="lg:col-span-9 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-64 rounded-2xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ChatPendingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] p-4 md:p-6">
      <div className="grid h-[72vh] grid-cols-1 gap-4 lg:grid-cols-12">
        <Skeleton className="lg:col-span-4 h-full rounded-2xl" />
        <Skeleton className="hidden lg:block lg:col-span-5 h-full rounded-2xl" />
        <Skeleton className="hidden lg:block lg:col-span-3 h-full rounded-2xl" />
      </div>
    </div>
  );
}

export function EvaluationPendingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 md:p-6">
      <Skeleton className="h-16 w-full rounded-2xl" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  );
}

export function ProfilePendingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 md:p-6">
      <Skeleton className="h-56 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export function CourseLearnPendingSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-5 p-4 md:p-6">
      <Skeleton className="h-[380px] w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  );
}

export function OnboardingPendingSkeleton() {
  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col justify-center space-y-5 p-4">
      <Skeleton className="h-10 w-64 rounded-xl" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
