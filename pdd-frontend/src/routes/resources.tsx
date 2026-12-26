import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { lazyWithRetry } from "../lib/route-resilience";
import { ResourcesPendingSkeleton, RouteErrorComponent } from "../components/RouteFallbacks";

export const Route = createFileRoute("/resources")({
  component: lazyRouteComponent(() => lazyWithRetry(() => import("../screens/ResourcesScreen"))),
  pendingComponent: ResourcesPendingSkeleton,
  pendingMs: 150,
  errorComponent: RouteErrorComponent,
});
