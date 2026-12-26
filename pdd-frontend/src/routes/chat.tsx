import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { lazyWithRetry } from "../lib/route-resilience";
import { ChatPendingSkeleton, RouteErrorComponent } from "../components/RouteFallbacks";

export const Route = createFileRoute("/chat")({
  component: lazyRouteComponent(() => lazyWithRetry(() => import("../screens/ChatScreen"))),
  pendingComponent: ChatPendingSkeleton,
  pendingMs: 150,
  errorComponent: RouteErrorComponent,
});
