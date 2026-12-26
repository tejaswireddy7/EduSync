import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { lazyWithRetry } from "../lib/route-resilience";
import { ProfilePendingSkeleton, RouteErrorComponent } from "../components/RouteFallbacks";

export const Route = createFileRoute("/u/$username")({
  component: lazyRouteComponent(() =>
    lazyWithRetry(() => import("../screens/PublicPortfolioScreen")),
  ),
  pendingComponent: ProfilePendingSkeleton,
  pendingMs: 150,
  errorComponent: RouteErrorComponent,
});
