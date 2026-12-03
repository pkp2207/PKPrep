export interface RateLimitResult {
  ok: boolean;
  /** Milliseconds until the next request is allowed (0 when `ok`). */
  retryAfterMs: number;
}

export interface RateLimiter {
  check(key: string, now?: number): RateLimitResult;
}

export interface WindowDecision extends RateLimitResult {
  /**
   * Hit timestamps (ms, ascending) still inside the window after this
   * decision, including `now` when the request was allowed. Never longer than
   * `limit`, so it is safe to persist as-is.
   */
  hits: number[];
}

/**
 * Pure sliding-window decision shared by the in-memory and Firestore limiters.
 * `previous` may be untrusted stored data: anything that is not a finite number
 * is ignored. Blocked requests are not recorded.
 */
export function evaluateWindow(
  previous: readonly unknown[],
  now: number,
  limit: number,
  windowMs: number
): WindowDecision {
  const windowStart = now - windowMs;
  const recent = previous
    .filter((time): time is number => typeof time === "number" && Number.isFinite(time))
    .filter((time) => time > windowStart)
    .sort((a, b) => a - b);

  if (recent.length >= limit) {
    // Allowed again once enough old hits have left the window to drop below the limit.
    const releasing = recent[recent.length - limit];
    return {
      ok: false,
      retryAfterMs: Math.max(0, releasing + windowMs - now),
      hits: recent.slice(-limit),
    };
  }

  return { ok: true, retryAfterMs: 0, hits: [...recent, now] };
}

/**
 * Sliding-window limiter held in memory. It is per server instance, so on a
 * multi-instance or serverless deployment it only slows abuse down; it is not a
 * hard quota. The Firestore-backed limiter in `rate-limit-store.ts` is the real
 * quota and falls back to this one when Firestore is unreachable.
 */
export function createRateLimiter(options: {
  limit: number;
  windowMs: number;
}): RateLimiter {
  const { limit, windowMs } = options;
  const hits = new Map<string, number[]>();

  return {
    check(key, now = Date.now()) {
      const decision = evaluateWindow(hits.get(key) ?? [], now, limit, windowMs);
      hits.set(key, decision.hits);

      // Keep the map from growing without bound.
      if (hits.size > 5000) {
        const windowStart = now - windowMs;
        for (const [storedKey, times] of hits) {
          if (times.every((time) => time <= windowStart)) hits.delete(storedKey);
        }
      }

      return { ok: decision.ok, retryAfterMs: decision.retryAfterMs };
    },
  };
}
