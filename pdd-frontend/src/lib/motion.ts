/**
 * EduSync Shared Motion Tokens
 * Spring-first physics and duration tokens designed to share cleanly
 * with Expo Reanimated + Gesture Handler on mobile.
 */

export interface SpringToken {
  type: "spring";
  stiffness: number;
  damping: number;
  mass: number;
}

export const SPRING_TOKENS = {
  snappy: { type: "spring", stiffness: 480, damping: 32, mass: 0.8 } satisfies SpringToken,
  smooth: { type: "spring", stiffness: 280, damping: 28, mass: 1 } satisfies SpringToken,
  bouncy: { type: "spring", stiffness: 380, damping: 18, mass: 0.9 } satisfies SpringToken,
} as const;

export const DURATION_TOKENS = {
  fast: 0.12, // 120ms
  base: 0.22, // 220ms
  slow: 0.4, // 400ms
} as const;

export const MOTION_TIMINGS = {
  staggerDelay: 0.04, // 40ms staggered list/card entrance
  reducedFade: { duration: DURATION_TOKENS.fast, ease: "easeOut" as const },
} as const;

/**
 * Route ordering used to infer forward (+1) vs backward (-1) slide direction.
 */
export const ROUTE_ORDER: Record<string, number> = {
  "/": 0,
  "/assessments": 1,
  "/chat": 2,
  "/evaluation": 3,
  "/resources": 4,
  "/profile": 5,
};

export function getRouteDirection(fromPath: string, toPath: string): 1 | -1 {
  const fromIdx = ROUTE_ORDER[fromPath] ?? 0;
  const toIdx = ROUTE_ORDER[toPath] ?? 0;
  return toIdx >= fromIdx ? 1 : -1;
}
