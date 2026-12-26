/**
 * Route Resilience Utilities:
 * - Dynamic import retry (2 retries + short backoff) with sessionStorage-guarded single reload
 * - Typed ChunkUpdateRequiredError & RequestTimeoutError
 * - AbortController + 10s timeout helper for route/data loaders
 */

export const CHUNK_RELOAD_GUARD_KEY = "edusync_chunk_reload_guard";
const CHUNK_RELOAD_COOLDOWN_MS = 30_000;

export class ChunkUpdateRequiredError extends Error {
  constructor(message = "A new version of EduSync is available.") {
    super(message);
    this.name = "ChunkUpdateRequiredError";
  }
}

export class RequestTimeoutError extends Error {
  constructor(message = "This request took longer than expected. Please try again.") {
    super(message);
    this.name = "RequestTimeoutError";
  }
}

export function isChunkLoadError(err: unknown): boolean {
  if (!err) return false;
  if (err instanceof ChunkUpdateRequiredError) return true;
  const msg = String((err as any)?.message || err).toLowerCase();
  const name = String((err as any)?.name || "").toLowerCase();
  return (
    name.includes("chunkloaderror") ||
    msg.includes("failed to fetch dynamically imported module") ||
    msg.includes("error loading dynamically imported module") ||
    msg.includes("importing a module script failed") ||
    msg.includes("loading chunk") ||
    msg.includes("unable to preload css")
  );
}

/**
 * Guards automatic chunk-mismatch reload with sessionStorage so a broken
 * asset never causes an infinite reload loop.
 */
export function attemptGuardedReload(
  triggerReload: () => void = () => {
    if (typeof window !== "undefined") window.location.reload();
  },
  nowMs: number = Date.now(),
): boolean {
  if (typeof window === "undefined" || !window.sessionStorage) return false;
  try {
    const raw = window.sessionStorage.getItem(CHUNK_RELOAD_GUARD_KEY);
    const lastTs = raw ? Number(raw) : 0;
    if (!Number.isFinite(lastTs) || lastTs <= 0 || nowMs - lastTs > CHUNK_RELOAD_COOLDOWN_MS) {
      window.sessionStorage.setItem(CHUNK_RELOAD_GUARD_KEY, String(nowMs));
      triggerReload();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function clearChunkReloadGuard(): void {
  if (typeof window === "undefined" || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(CHUNK_RELOAD_GUARD_KEY);
  } catch {}
}

export async function lazyWithRetry<T>(
  importer: () => Promise<T>,
  options?: {
    retries?: number;
    delayMs?: number;
    onChunkReload?: () => boolean;
  },
): Promise<T> {
  const retries = options?.retries ?? 2;
  const delayMs = options?.delayMs ?? 300;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const mod = await importer();
      clearChunkReloadGuard();
      return mod;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((res) => setTimeout(res, delayMs * (attempt + 1)));
      }
    }
  }

  if (isChunkLoadError(lastError)) {
    const reloaded = options?.onChunkReload
      ? options.onChunkReload()
      : attemptGuardedReload();
    if (reloaded) {
      // Hold briefly if browser is mid-reload so fallback doesn't flash unnecessarily
      await new Promise((res) => setTimeout(res, 1500));
    }
    throw new ChunkUpdateRequiredError(
      "A new version of EduSync was deployed. Reload to load the latest view.",
    );
  }

  throw lastError;
}

/**
 * Wraps any promise / async factory with an AbortController and timeout (default 10s).
 */
export async function withTimeoutAndAbort<T>(
  factory: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number = 10_000,
  label: string = "Page data",
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new RequestTimeoutError(
        `${label} timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`,
      );
      controller.abort(err);
      reject(err);
    }, timeoutMs);
  });

  try {
    return await Promise.race([factory(controller.signal), timeoutPromise]);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}
