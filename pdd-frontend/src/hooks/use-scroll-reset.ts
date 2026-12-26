import { useLayoutEffect } from "react";
import type React from "react";

/**
 * Resets scroll to top before paint on the real scroll container (plus window fallback)
 * whenever `dependency` (e.g. route pathname or quiz stage) changes, and optionally
 * moves focus to the page's primary heading for keyboard/screen-reader continuity.
 */
export function useScrollToTop(
  dependency: unknown,
  scrollContainerRef?: React.RefObject<HTMLElement | null>,
  options?: { focusHeading?: boolean },
) {
  useLayoutEffect(() => {
    const container = scrollContainerRef?.current;
    if (container && typeof container.scrollTo === "function") {
      try {
        container.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      } catch {
        container.scrollTop = 0;
      }
    }

    if (typeof window !== "undefined") {
      try {
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      } catch {
        window.scrollTo(0, 0);
      }
    }

    if (options?.focusHeading && container) {
      const timer = window.setTimeout(() => {
        const heading = container.querySelector<HTMLElement>("h1, [data-page-heading]");
        if (heading) {
          if (!heading.hasAttribute("tabindex")) {
            heading.setAttribute("tabindex", "-1");
          }
          heading.focus({ preventScroll: true });
        }
      }, 40);
      return () => window.clearTimeout(timer);
    }
  }, [dependency, scrollContainerRef, options?.focusHeading]);
}
