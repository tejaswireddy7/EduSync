import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MotionConfig } from "framer-motion";
import { HapticPattern, triggerHaptic } from "./haptics";

export type MotionLevel = "full" | "reduced" | "off";
export type DensityMode = "comfortable" | "compact";

export interface AppearancePreferences {
  motionLevel: MotionLevel;
  density: DensityMode;
  hapticsEnabled: boolean;
  soundEnabled: boolean;
}

const PREFS_STORAGE_KEY = "edusync-preferences";

const DEFAULT_PREFS: AppearancePreferences = {
  motionLevel: "full",
  density: "comfortable",
  hapticsEnabled: true,
  soundEnabled: false,
};

interface PreferencesContextValue extends AppearancePreferences {
  osPrefersReducedMotion: boolean;
  /** True when movement should collapse to simple fades or instant updates */
  prefersReducedMotion: boolean;
  /** True when motion is completely disabled ("off") */
  motionDisabled: boolean;
  setMotionLevel: (level: MotionLevel) => void;
  setDensity: (density: DensityMode) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  haptic: (pattern: HapticPattern) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function loadStoredPrefs(): AppearancePreferences {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      motionLevel:
        parsed.motionLevel === "full" ||
        parsed.motionLevel === "reduced" ||
        parsed.motionLevel === "off"
          ? parsed.motionLevel
          : DEFAULT_PREFS.motionLevel,
      density:
        parsed.density === "compact" || parsed.density === "comfortable"
          ? parsed.density
          : DEFAULT_PREFS.density,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === "boolean"
          ? parsed.hapticsEnabled
          : DEFAULT_PREFS.hapticsEnabled,
      soundEnabled:
        typeof parsed.soundEnabled === "boolean"
          ? parsed.soundEnabled
          : DEFAULT_PREFS.soundEnabled,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<AppearancePreferences>(() => loadStoredPrefs());
  const [osPrefersReducedMotion, setOsPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e: MediaQueryListEvent) => setOsPrefersReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const persist = useCallback((next: AppearancePreferences) => {
    setPrefs(next);
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-density", prefs.density);
  }, [prefs.density]);

  const setMotionLevel = useCallback(
    (motionLevel: MotionLevel) => persist({ ...prefs, motionLevel }),
    [prefs, persist],
  );
  const setDensity = useCallback(
    (density: DensityMode) => persist({ ...prefs, density }),
    [prefs, persist],
  );
  const setHapticsEnabled = useCallback(
    (hapticsEnabled: boolean) => persist({ ...prefs, hapticsEnabled }),
    [prefs, persist],
  );
  const setSoundEnabled = useCallback(
    (soundEnabled: boolean) => persist({ ...prefs, soundEnabled }),
    [prefs, persist],
  );

  const motionDisabled = prefs.motionLevel === "off";
  const prefersReducedMotion = osPrefersReducedMotion || prefs.motionLevel !== "full";

  const haptic = useCallback(
    (pattern: HapticPattern) => {
      triggerHaptic(pattern, prefs.hapticsEnabled);
    },
    [prefs.hapticsEnabled],
  );

  const value = useMemo<PreferencesContextValue>(
    () => ({
      ...prefs,
      osPrefersReducedMotion,
      prefersReducedMotion,
      motionDisabled,
      setMotionLevel,
      setDensity,
      setHapticsEnabled,
      setSoundEnabled,
      haptic,
    }),
    [
      prefs,
      osPrefersReducedMotion,
      prefersReducedMotion,
      motionDisabled,
      setMotionLevel,
      setDensity,
      setHapticsEnabled,
      setSoundEnabled,
      haptic,
    ],
  );

  return (
    <PreferencesContext.Provider value={value}>
      <MotionConfig reducedMotion={prefersReducedMotion ? "always" : "user"}>
        {children}
      </MotionConfig>
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error("usePreferences must be used within a PreferencesProvider");
  }
  return ctx;
}
