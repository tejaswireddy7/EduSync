import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { lazyWithRetry } from "../lib/route-resilience";
import { OnboardingPendingSkeleton, RouteErrorComponent } from "../components/RouteFallbacks";

export const Route = createFileRoute("/onboarding")({
  validateSearch: (search: Record<string, unknown>): { retake?: string } => ({
    retake: typeof search.retake === "string" ? search.retake : undefined,
  }),
  component: lazyRouteComponent(() => lazyWithRetry(() => import("../screens/OnboardingScreen"))),
  pendingComponent: OnboardingPendingSkeleton,
  pendingMs: 150,
  errorComponent: RouteErrorComponent,
});
