import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  LEGACY_THEME_STORAGE_KEY,
  THEME_LIST,
  THEME_STORAGE_KEY,
  THEMES,
  ThemeDefinition,
  ThemeId,
  isValidThemeId,
  normalizeThemeId,
} from "./tokens";
import { useDashboardStore } from "./store";

interface ThemeContextValue {
  theme: ThemeId;
  themeDef: ThemeDefinition;
  themes: ThemeDefinition[];
  isDark: boolean;
  setTheme: (next: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function resolveInitialTheme(): ThemeId {
  if (typeof window === "undefined") return "aurora";

  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isValidThemeId(saved)) return saved;

    const legacy = window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (legacy) return normalizeThemeId(legacy);

    if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
      return "midnight";
    }
  } catch {
    // Ignore storage/matchMedia errors in restricted environments
  }

  return "aurora";
}

export function applyThemeToDocument(themeId: ThemeId, animate = false) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const def = THEMES[themeId];

  if (animate && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("theme-transitioning");
    window.setTimeout(() => {
      root.classList.remove("theme-transitioning");
    }, 320);
  }

  root.setAttribute("data-theme", themeId);
  if (def.isDark) {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  root.style.colorScheme = def.isDark ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const store = useDashboardStore();
  const [theme, setThemeState] = useState<ThemeId>(() => resolveInitialTheme());

  useEffect(() => {
    applyThemeToDocument(theme, false);
  }, []);

  // Sync if store.appTheme changes externally (e.g. from legacy ProfileScreen picker)
  useEffect(() => {
    const normalized = normalizeThemeId(store.appTheme);
    if (normalized !== theme) {
      setThemeState(normalized);
      applyThemeToDocument(normalized, true);
    }
  }, [store.appTheme]);

  // Listen to OS color-scheme changes only if user hasn't picked a theme manually
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent) => {
      try {
        const explicit = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (explicit) return;
      } catch {
        return;
      }
      const next: ThemeId = event.matches ? "midnight" : "aurora";
      setThemeState(next);
      applyThemeToDocument(next, true);
    };

    mq.addEventListener?.("change", handleChange);
    return () => mq.removeEventListener?.("change", handleChange);
  }, []);

  const setTheme = useCallback(
    (next: ThemeId) => {
      setThemeState(next);
      applyThemeToDocument(next, true);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors
      }
      store.setAppTheme(next);
    },
    [store],
  );

  const value = useMemo<ThemeContextValue>(() => {
    const themeDef = THEMES[theme];
    return {
      theme,
      themeDef,
      themes: THEME_LIST,
      isDark: themeDef.isDark,
      setTheme,
    };
  }, [theme, setTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
