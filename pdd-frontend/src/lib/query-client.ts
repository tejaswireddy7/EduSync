import { QueryClient } from "@tanstack/react-query";
import {
  computeBackoffDelay,
  isBackgroundRefreshPaused,
} from "./query-policy";

export * from "./query-policy";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      retryDelay: (attemptIndex) => computeBackoffDelay(attemptIndex),
      refetchOnWindowFocus: () => !isBackgroundRefreshPaused(),
      refetchOnReconnect: () => !isBackgroundRefreshPaused(),
      refetchIntervalInBackground: false,
    },
  },
});
