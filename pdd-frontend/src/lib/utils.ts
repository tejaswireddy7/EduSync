import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merges Tailwind CSS class names safely with conflict resolution.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Legacy helper for merging React Native StyleProp arrays safely.
 */
export function cnStyles<T>(...styles: Array<T | undefined | null | false>): T[] {
  return styles.filter(Boolean) as T[];
}
