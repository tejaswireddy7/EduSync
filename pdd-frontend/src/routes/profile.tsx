import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { lazyWithRetry } from "../lib/route-resilience";
import { ProfilePendingSkeleton, RouteErrorComponent } from "../components/RouteFallbacks";

export const Route = createFileRoute("/profile")({
  component: lazyRouteComponent(() => lazyWithRetry(() => import("../screens/ProfileScreen"))),
  pendingComponent: ProfilePendingSkeleton,
  pendingMs: 150,
  errorComponent: RouteErrorComponent,
});
