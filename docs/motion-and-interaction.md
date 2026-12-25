# EduSync Motion & Interaction System

This document captures the spring-first motion tokens, gesture thresholds, haptics, and reusable animated components introduced in **Phase A** (with Phase B+ additions documented as they land).

## 1. Motion Principles

- **Feedback within 100ms**: Interactive elements respond immediately on press/hover via spring-damped `transform` and `opacity`.
- **60fps GPU-only properties**: Animations target `transform`, `opacity`, and SVG `stroke-dashoffset` only—never layout-triggering properties like `width` or `top`.
- **Spring physics by default**: Defined in [motion.ts](../pdd-frontend/src/lib/motion.ts) so Web (Framer Motion) and Mobile (Expo Reanimated + Gesture Handler) share identical physics:
  - `SPRING_TOKENS.snappy`: `{ type: "spring", stiffness: 480, damping: 32, mass: 0.8 }` — Tabs, sidebar active indicator, button press, magnetic pull, hover lift.
  - `SPRING_TOKENS.smooth`: `{ type: "spring", stiffness: 280, damping: 28, mass: 1 }` — Page transitions, animated counters, progress bars/rings, staggered list entrances.
  - `SPRING_TOKENS.bouncy`: `{ type: "spring", stiffness: 380, damping: 18, mass: 0.9 }` — Badge unlock bounce, level-up trophy, checkmark morph.
- **Duration tokens** (used for crossfades & reduced-motion fallbacks):
  - `fast`: `120ms` (`0.12s`)
  - `base`: `220ms` (`0.22s`)
  - `slow`: `400ms` (`0.4s`)
- **Stagger**: `40ms` (`0.04s`) per item via `StaggerList` / `StaggerItem`.
- **Reduced Motion**: Managed by [PreferencesProvider](../pdd-frontend/src/lib/preferences.tsx), combining OS `prefers-reduced-motion` with user preference (`full` / `reduced` / `off`). Under reduced motion, positional slides and confetti collapse to crisp opacity fades or instant updates.

## 2. Haptics (`navigator.vibrate`)

Defined in [haptics.ts](../pdd-frontend/src/lib/haptics.ts) and gated behind `hapticsEnabled` in `PreferencesProvider`:
- `tap`: `10ms`
- `success`: `[12, 30, 18]`
- `error`: `[28, 45, 28]`
- `celebrate`: `[15, 30, 15, 30, 30]`

## 3. Phase A Components

| Component | Location | Capabilities |
| --- | --- | --- |
| `PageTransition` & `SharedElement` | [PageTransition.tsx](../pdd-frontend/src/components/motion/PageTransition.tsx) | Direction-aware route slides (forward = slide left, back = slide right) + `layoutId` shared element wrapper |
| `StaggerList`, `StaggerItem`, `SkeletonCrossfade`, `ChartReveal` | [MotionPrimitives.tsx](../pdd-frontend/src/components/motion/MotionPrimitives.tsx) | 40ms staggered entrances, layout animations, skeleton-to-content crossfade, chart draw-in |
| `AnimatedNumber` | [AnimatedNumber.tsx](../pdd-frontend/src/components/motion/AnimatedNumber.tsx) | Spring-driven `tabular-nums` counter for XP, Career Fit, and streaks |
| `SegmentedControl` | [SegmentedControl.tsx](../pdd-frontend/src/components/motion/SegmentedControl.tsx) | `layoutId` sliding pill indicator + keyboard arrow navigation |
| `Tabs` (`TabsList`, `TabsTrigger`, `TabsContent`) | [tabs.tsx](../pdd-frontend/src/components/ui/tabs.tsx) | Radix Tabs enhanced with `layoutId` sliding pill (`default`) and underline (`underline`) indicators |
| `Progress` & `ProgressRing` | [progress.tsx](../pdd-frontend/src/components/ui/progress.tsx) | `scaleX` spring linear bar + animated SVG ring with `AnimatedNumber` |
| `Button` | [button.tsx](../pdd-frontend/src/components/ui/button.tsx) | `0.97` press scale, optional `magnetic` desktop hover, morphing `idle -> loading -> success` checkmark |
| `Card` | [card.tsx](../pdd-frontend/src/components/ui/card.tsx) | Hover lift + press scale on `interactive`, optional desktop 3D `tilt` parallax |
| `StreakFlame`, `BadgeUnlockCard`, `LevelUpModal`, `triggerConfetti` | [Celebrations.tsx](../pdd-frontend/src/components/motion/Celebrations.tsx) | Growing flame tiers, shine-sweep badge unlock, level-up dialog with XP bar & confetti |
| `MotionShowcaseModal` | [MotionShowcaseModal.tsx](../pdd-frontend/src/components/motion/MotionShowcaseModal.tsx) | Interactive Phase A preview accessible from the top bar ("Motion Lab") |

## 4. Changelog

### Phase A — Motion System
- Added `framer-motion`, `@use-gesture/react`, `canvas-confetti`, and `lottie-react`.
- Created shared motion tokens (`SPRING_TOKENS`, `DURATION_TOKENS`), haptics helper, and `PreferencesProvider` (`motionLevel`, `density`, `hapticsEnabled`, `soundEnabled`).
- Wired direction-aware `<PageTransition>`, `layoutId` sliding sidebar & mobile nav active pills, live animated XP counter, and `<StreakFlame>` into [__root.tsx](../pdd-frontend/src/routes/__root.tsx).
- Added interactive **Motion Lab** preview modal in the top bar for live inspection of counters, sliding tabs, morphing buttons, 3D tilt cards, and celebrations.
