import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { lazyWithRetry } from "../lib/route-resilience";
import { CourseLearnPendingSkeleton, RouteErrorComponent } from "../components/RouteFallbacks";

export const Route = createFileRoute("/course-learn")({
  component: lazyRouteComponent(() => lazyWithRetry(() => import("../screens/CourseLearnScreen"))),
  pendingComponent: CourseLearnPendingSkeleton,
  pendingMs: 150,
  errorComponent: RouteErrorComponent,
});
