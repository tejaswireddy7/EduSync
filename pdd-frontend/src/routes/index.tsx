import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { lazyWithRetry } from "../lib/route-resilience";
import { DashboardPendingSkeleton, RouteErrorComponent } from "../components/RouteFallbacks";

export const Route = createFileRoute("/")({
  component: lazyRouteComponent(() => lazyWithRetry(() => import("../screens/DashboardScreen"))),
  pendingComponent: DashboardPendingSkeleton,
  pendingMs: 150,
  errorComponent: RouteErrorComponent,
});
