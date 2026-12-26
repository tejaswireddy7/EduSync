import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { lazyWithRetry } from "../lib/route-resilience";
import { EvaluationPendingSkeleton, RouteErrorComponent } from "../components/RouteFallbacks";

export const Route = createFileRoute("/evaluation")({
  component: lazyRouteComponent(() => lazyWithRetry(() => import("../screens/EvaluationScreen"))),
  pendingComponent: EvaluationPendingSkeleton,
  pendingMs: 150,
  errorComponent: RouteErrorComponent,
});
