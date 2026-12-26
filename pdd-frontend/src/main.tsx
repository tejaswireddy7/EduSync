import React from "react";
import ReactDOM from "react-dom/client";
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { routeTree } from "./routeTree.gen";
import { RouteErrorComponent, DashboardPendingSkeleton } from "./components/RouteFallbacks";
import "./styles.css";

if (typeof window !== "undefined") {
  (window as any).env = import.meta.env;
}

// Unregister any legacy service workers (e.g. from other dev servers on the same port)
if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      registration.unregister();
    }
  });
}

const queryClient = new QueryClient();

// Create client-only router instance
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPendingMs: 150,
  defaultPendingMinMs: 120,
  defaultPendingComponent: DashboardPendingSkeleton,
  defaultErrorComponent: RouteErrorComponent,
});

// Register the router instance for type safety
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </React.StrictMode>,
);
