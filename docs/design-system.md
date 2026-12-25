# EduSync Design System

This document describes the EduSync web & shared Expo design system introduced in Phase 1.

## 1. Design Tokens

All web tokens are exposed via Tailwind CSS 4 `@theme inline` in [styles.css](../pdd-frontend/src/styles.css) and mirrored as pure TypeScript constants in [tokens.ts](../pdd-frontend/src/lib/tokens.ts) so the Expo mobile app (`App.tsx` and `store.ts`) can share the exact same color and typography values.

### Semantic Color Tokens

| Token | CSS Variable | Purpose |
| --- | --- | --- |
| `background` | `--background` / `bg-background` | Primary app canvas |
| `surface` | `--surface` / `bg-surface` | Cards, panels, top bar, sidebar |
| `surface-2` | `--surface-2` / `bg-surface-2` | Secondary/nested surfaces, pills, inputs |
| `border` | `--border` / `border-border` | Hairline dividers and component borders |
| `text` | `--text` / `text-text` | Primary readable body & heading text |
| `text-muted` | `--text-muted` / `text-text-muted` | Secondary metadata, labels, placeholders |
| `primary` | `--primary` / `bg-primary` | Brand action & active indicator color |
| `primary-foreground` | `--primary-foreground` | Foreground text/icons on `primary` |
| `accent` | `--accent` / `bg-accent` | Secondary highlight / career accent |
| `success` | `--success` / `text-success` | Positive states, verified badges, streaks |
| `warning` | `--warning` / `text-warning` | Upcoming deadlines, attention indicators |
| `danger` | `--danger` / `text-danger` | Errors, overdue alerts, destructive actions |

### Typography

- **Display / Headings**: `Plus Jakarta Sans` (`--font-display`)
- **Body / UI**: `Inter` (`--font-sans`)
- **Scale & Utility Classes**:
  - `.type-display` — `2.25rem` (`36px`), line-height `1.15`, tracking `-0.03em`, weight `800`
  - `.type-h1` — `1.75rem` (`28px`), line-height `1.2`, tracking `-0.025em`, weight `700`
  - `.type-h2` — `1.375rem` (`22px`), line-height `1.25`, tracking `-0.02em`, weight `700`
  - `.type-h3` — `1.125rem` (`18px`), line-height `1.35`, tracking `-0.015em`, weight `600`
  - `.type-h4` — `0.9375rem` (`15px`), line-height `1.4`, tracking `-0.01em`, weight `600`
  - `.type-body` — `0.875rem` (`14px`), line-height `1.55`, weight `400`
  - `.type-caption` — `0.75rem` (`12px`), line-height `1.4`, weight `500`

### Radius, Shadows & Spacing

- **Radius**: `--radius-xs` (`4px`) through `--radius-3xl` (`24px`) and `--radius-full`
- **Shadows**: `--shadow-xs`, `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-xl`, `--shadow-glow`
- **Spacing**: `--spacing-page` (`1.5rem`), `--spacing-section` (`2rem`), `--spacing-card` (`1.25rem`), `--spacing-gutter` (`1rem`)

## 2. Themes (`data-theme` on `<html>`)

Five themes are supported via `[data-theme="<id>"]`, persisted to `localStorage` (`edusync-theme`), and initialized synchronously in `index.html` to prevent flash-of-unstyled-content:

1. **Aurora (`aurora`)** — Clean light slate (`#f8fafc`) and white surfaces with indigo-violet (`#4f46e5` / `#7c3aed`) primary/accent.
2. **Midnight (`midnight`)** — Deep navy surfaces (`#070b14` / `#0f172a`) with electric blue/cyan (`#38bdf8` / `#22d3ee`) accents.
3. **Sunrise (`sunrise`)** — Warm cream background (`#fffaf5`) with coral/orange (`#ea580c` / `#f43f5e`) accents.
4. **Forest (`forest`)** — Low-contrast soft sage greens (`#eef4f0` / `#f7fbf8`, `#2d6a4f` primary) for calm extended study sessions.
5. **Contrast (`contrast`)** — WCAG AAA high-contrast dark mode (`#000000` background, `#ffffff` text, `#fde047` primary, `#d4d4d8` crisp borders).

On first visit (when no saved theme exists), `prefers-color-scheme: dark` selects `midnight`, otherwise `aurora`. Switching themes adds `.theme-transitioning` briefly for smooth color interpolation (respecting `prefers-reduced-motion: reduce`).

## 3. Component Library (`src/components/ui`)

All primitives wrap Radix UI / `cmdk` / `vaul` / `sonner` and consume semantic CSS variables:

- `Button` (`default`, `secondary`, `accent`, `outline`, `ghost`, `destructive`, `success`, `link`; sizes `xs`, `sm`, `default`, `lg`, `icon`, `icon-sm`; `loading`)
- `Card` (`default`, `elevated`, `interactive`, `surface2`, `outline`; padding `none`, `sm`, `default`, `lg`)
- `Badge` (`default`, `secondary`, `accent`, `success`, `warning`, `danger`, `destructive`, `subtle`, `outline`; sizes `sm`, `default`, `lg`)
- `Tabs` (`default` pill list and `underline` bar)
- `Dialog` & `Drawer`
- `DropdownMenu` (used by `ThemeSwitcher`)
- `Tooltip`
- `Toast` (`toast`, `Toaster`, `ToastBanner`)
- `Progress` (linear bar with semantic variants + SVG `ProgressRing`)
- `Avatar` (sizes `xs`–`xl` + `status` indicator)
- `Skeleton` (`Skeleton`, `SkeletonText`, `SkeletonCard`)
- `EmptyState`
- `Input` (label, hint, error, left/right icons, sizes)
- `Select`
- `Switch`
- `Command` + `CommandPalette` (`Ctrl/Cmd+K` global navigation, course/resource jump, and theme switching)
