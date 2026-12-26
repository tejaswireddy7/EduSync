/**
 * EduSync Design Tokens
 * Shared across Web (Tailwind CSS 4 CSS variables) and Mobile (Expo / React Native).
 * Keep pure TypeScript constants here with no DOM or React Native dependencies.
 */

export type ThemeId = "aurora" | "midnight" | "sunrise" | "forest" | "contrast";

export interface ThemeColorTokens {
  background: string;
  surface: string;
  surface2: string;
  surfacePaper: string;
  paperDot: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryForeground: string;
  authPrimary: string;
  authPrimaryForeground: string;
  authHighlight: string;
  accent: string;
  accentForeground: string;
  success: string;
  successForeground: string;
  warning: string;
  warningForeground: string;
  danger: string;
  dangerForeground: string;
  ring: string;
  // Legacy Expo compatibility aliases
  card: string;
  subtext: string;
  secondary: string;
  divider: string;
  inputBg: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  description: string;
  isDark: boolean;
  isHighContrast?: boolean;
  colors: ThemeColorTokens;
}

export const THEME_STORAGE_KEY = "edusync-theme";
export const LEGACY_THEME_STORAGE_KEY = "app-theme";

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  aurora: {
    id: "aurora",
    name: "Aurora",
    tagline: "Light · Indigo-Violet",
    description: "Crisp daylight surfaces with focused indigo-violet accents",
    isDark: false,
    colors: {
      background: "#f8fafc",
      surface: "#ffffff",
      surface2: "#f1f5f9",
      surfacePaper: "#f7f4eb",
      paperDot: "rgba(15, 23, 42, 0.08)",
      border: "#e2e8f0",
      text: "#0f172a",
      textMuted: "#64748b",
      primary: "#4f46e5",
      primaryForeground: "#ffffff",
      authPrimary: "#0f766e",
      authPrimaryForeground: "#ffffff",
      authHighlight: "#fde047",
      accent: "#7c3aed",
      accentForeground: "#ffffff",
      success: "#10b981",
      successForeground: "#ffffff",
      warning: "#f59e0b",
      warningForeground: "#1e1b18",
      danger: "#ef4444",
      dangerForeground: "#ffffff",
      ring: "#4f46e5",
      card: "#ffffff",
      subtext: "#64748b",
      secondary: "#475569",
      divider: "#f1f5f9",
      inputBg: "#f8fafc",
    },
  },
  midnight: {
    id: "midnight",
    name: "Midnight",
    tagline: "Dark · Electric Cyan",
    description: "Deep navy surfaces with crisp electric blue and cyan highlights",
    isDark: true,
    colors: {
      background: "#070b14",
      surface: "#0f172a",
      surface2: "#172033",
      surfacePaper: "#0a1220",
      paperDot: "transparent",
      border: "#1e293b",
      text: "#f8fafc",
      textMuted: "#94a3b8",
      primary: "#38bdf8",
      primaryForeground: "#061325",
      authPrimary: "#14b8a6",
      authPrimaryForeground: "#04211e",
      authHighlight: "#facc15",
      accent: "#22d3ee",
      accentForeground: "#061325",
      success: "#34d399",
      successForeground: "#052e16",
      warning: "#fbbf24",
      warningForeground: "#1e1b18",
      danger: "#f87171",
      dangerForeground: "#1f0909",
      ring: "#38bdf8",
      card: "#0f172a",
      subtext: "#94a3b8",
      secondary: "#94a3b8",
      divider: "#1e293b",
      inputBg: "#111827",
    },
  },
  sunrise: {
    id: "sunrise",
    name: "Sunrise",
    tagline: "Warm Light · Coral",
    description: "Warm cream canvas with energetic coral-orange accents",
    isDark: false,
    colors: {
      background: "#fffaf5",
      surface: "#ffffff",
      surface2: "#fef2e6",
      surfacePaper: "#fbf2e6",
      paperDot: "rgba(124, 45, 18, 0.09)",
      border: "#f3dfd0",
      text: "#1f1610",
      textMuted: "#786152",
      primary: "#ea580c",
      primaryForeground: "#ffffff",
      authPrimary: "#c2410c",
      authPrimaryForeground: "#ffffff",
      authHighlight: "#fde047",
      accent: "#f43f5e",
      accentForeground: "#ffffff",
      success: "#16a34a",
      successForeground: "#ffffff",
      warning: "#d97706",
      warningForeground: "#ffffff",
      danger: "#dc2626",
      dangerForeground: "#ffffff",
      ring: "#ea580c",
      card: "#ffffff",
      subtext: "#786152",
      secondary: "#5c493e",
      divider: "#faeadc",
      inputBg: "#fff5eb",
    },
  },
  forest: {
    id: "forest",
    name: "Forest",
    tagline: "Focus Mode · Soft Sage",
    description: "Low-contrast soft greens designed for calm, long study sessions",
    isDark: false,
    colors: {
      background: "#eef4f0",
      surface: "#f7fbf8",
      surface2: "#e2ece6",
      surfacePaper: "#e6efe9",
      paperDot: "rgba(25, 42, 34, 0.08)",
      border: "#cde0d5",
      text: "#192a22",
      textMuted: "#4e675a",
      primary: "#2d6a4f",
      primaryForeground: "#ffffff",
      authPrimary: "#1b4332",
      authPrimaryForeground: "#ffffff",
      authHighlight: "#eab308",
      accent: "#40916c",
      accentForeground: "#ffffff",
      success: "#2d6a4f",
      successForeground: "#ffffff",
      warning: "#b45309",
      warningForeground: "#ffffff",
      danger: "#c2410c",
      dangerForeground: "#ffffff",
      ring: "#2d6a4f",
      card: "#f7fbf8",
      subtext: "#4e675a",
      secondary: "#3b5246",
      divider: "#dce8e1",
      inputBg: "#e9f1ec",
    },
  },
  contrast: {
    id: "contrast",
    name: "Contrast",
    tagline: "WCAG AAA · High Contrast",
    description: "Maximum legibility with AAA contrast ratios and crisp borders",
    isDark: true,
    isHighContrast: true,
    colors: {
      background: "#000000",
      surface: "#0a0a0a",
      surface2: "#171717",
      surfacePaper: "#000000",
      paperDot: "transparent",
      border: "#d4d4d8",
      text: "#ffffff",
      textMuted: "#e4e4e7",
      primary: "#fde047",
      primaryForeground: "#000000",
      authPrimary: "#fde047",
      authPrimaryForeground: "#000000",
      authHighlight: "#38bdf8",
      accent: "#38bdf8",
      accentForeground: "#000000",
      success: "#4ade80",
      successForeground: "#000000",
      warning: "#fbbf24",
      warningForeground: "#000000",
      danger: "#fca5a5",
      dangerForeground: "#000000",
      ring: "#fde047",
      card: "#0a0a0a",
      subtext: "#e4e4e7",
      secondary: "#ffffff",
      divider: "#52525b",
      inputBg: "#121212",
    },
  },
};

export const THEME_LIST: ThemeDefinition[] = [
  THEMES.aurora,
  THEMES.midnight,
  THEMES.sunrise,
  THEMES.forest,
  THEMES.contrast,
];

export const TYPOGRAPHY_SCALE = {
  fontFamily: {
    display: "Plus Jakarta Sans",
    body: "Inter",
    serif: "Fraunces",
  },
  scale: {
    display: { fontSize: 36, lineHeight: 1.15, letterSpacing: -0.03, fontWeight: "800" as const },
    h1: { fontSize: 28, lineHeight: 1.2, letterSpacing: -0.025, fontWeight: "700" as const },
    h2: { fontSize: 22, lineHeight: 1.25, letterSpacing: -0.02, fontWeight: "700" as const },
    h3: { fontSize: 18, lineHeight: 1.35, letterSpacing: -0.015, fontWeight: "600" as const },
    h4: { fontSize: 15, lineHeight: 1.4, letterSpacing: -0.01, fontWeight: "600" as const },
    body: { fontSize: 14, lineHeight: 1.55, letterSpacing: 0, fontWeight: "400" as const },
    caption: { fontSize: 12, lineHeight: 1.4, letterSpacing: 0.01, fontWeight: "500" as const },
  },
} as const;

export const SPACING_TOKENS = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  "2xl": 32,
  "3xl": 48,
  card: 20,
  page: 24,
  section: 32,
  gutter: 16,
} as const;

export const RADIUS_TOKENS = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  "2xl": 20,
  "3xl": 24,
  full: 9999,
} as const;

export function isValidThemeId(value: string | null | undefined): value is ThemeId {
  return Boolean(value && value in THEMES);
}

export function normalizeThemeId(value: string | null | undefined): ThemeId {
  if (value === "dark") return "midnight";
  if (value === "light") return "aurora";
  if (isValidThemeId(value)) return value;
  return "aurora";
}
