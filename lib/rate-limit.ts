export interface RateLimitResult {
  ok: boolean;
  /** Milliseconds until the next request is allowed (0 when `ok`). */
  retryAfterMs: number;
}

export interface RateLimiter {
  check(key: string, now?: number): RateLimitResult;
}

/**
 * Sliding-window limiter held in memory. It is per server instance, so on a
 * multi-instance or serverless deployment it only slows abuse down; it is not a
 * hard quota.
 */
export function createRateLimiter(options: {
  limit: number;
  windowMs: number;
}): RateLimiter {
  const { limit, windowMs } = options;
  const hits = new Map<string, number[]>();

  return {
    check(key, now = Date.now()) {
      const windowStart = now - windowMs;
      const recent = (hits.get(key) ?? []).filter((time) => time > windowStart);

      if (recent.length >= limit) {
        hits.set(key, recent);
        return { ok: false, retryAfterMs: recent[0] + windowMs - now };
      }

      recent.push(now);
      hits.set(key, recent);

      // Keep the map from growing without bound.
      if (hits.size > 5000) {
        for (const [storedKey, times] of hits) {
          if (times.every((time) => time <= windowStart)) hits.delete(storedKey);
        }
      }

      return { ok: true, retryAfterMs: 0 };
    },
  };
}
