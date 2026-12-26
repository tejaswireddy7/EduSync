import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { lazyWithRetry } from "../lib/route-resilience";
import { AssessmentsPendingSkeleton, RouteErrorComponent } from "../components/RouteFallbacks";

export const Route = createFileRoute("/assessments")({
  component: lazyRouteComponent(() => lazyWithRetry(() => import("../screens/AssessmentsScreen"))),
  pendingComponent: AssessmentsPendingSkeleton,
  pendingMs: 150,
  errorComponent: RouteErrorComponent,
});
