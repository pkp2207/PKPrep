import { describe, expect, it } from "vitest";

import { createRateLimiter, evaluateWindow } from "@/lib/rate-limit";

describe("evaluateWindow", () => {
  it("allows and records the hit when under the limit", () => {
    expect(evaluateWindow([], 100, 2, 1000)).toEqual({
      ok: true,
      retryAfterMs: 0,
      hits: [100],
    });
    expect(evaluateWindow([50], 100, 2, 1000).hits).toEqual([50, 100]);
  });

  it("blocks at the limit with the retry time and does not record the hit", () => {
    const decision = evaluateWindow([0, 100], 200, 2, 1000);

    expect(decision.ok).toBe(false);
    expect(decision.retryAfterMs).toBe(800);
    expect(decision.hits).toEqual([0, 100]);
  });

  it("drops hits that left the window", () => {
    const decision = evaluateWindow([0, 500], 1000, 2, 1000);

    expect(decision).toEqual({ ok: true, retryAfterMs: 0, hits: [500, 1000] });
  });

  it("never returns more than `limit` hits, even if more were stored", () => {
    const decision = evaluateWindow([10, 20, 30, 40], 50, 2, 1000);

    expect(decision.ok).toBe(false);
    expect(decision.hits).toEqual([30, 40]);
    // Needs two hits to expire before a slot frees up: 30 + 1000 - 50.
    expect(decision.retryAfterMs).toBe(980);
  });

  it("ignores stored values that are not finite numbers", () => {
    const decision = evaluateWindow([NaN, "x", null, 90, Infinity], 100, 2, 1000);

    expect(decision).toEqual({ ok: true, retryAfterMs: 0, hits: [90, 100] });
  });
});

describe("createRateLimiter", () => {
  it("allows up to the limit, then blocks with a retry time", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });

    expect(limiter.check("user", 0).ok).toBe(true);
    expect(limiter.check("user", 100).ok).toBe(true);

    const blocked = limiter.check("user", 200);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBe(800);
  });

  it("allows again once the window has passed", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });

    expect(limiter.check("user", 0).ok).toBe(true);
    expect(limiter.check("user", 999).ok).toBe(false);
    expect(limiter.check("user", 1001).ok).toBe(true);
  });

  it("tracks keys independently", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });

    expect(limiter.check("a", 0).ok).toBe(true);
    expect(limiter.check("b", 0).ok).toBe(true);
    expect(limiter.check("a", 1).ok).toBe(false);
  });

  it("does not count blocked requests against the window", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 1000 });

    limiter.check("user", 0);
    limiter.check("user", 500); // blocked
    expect(limiter.check("user", 1001).ok).toBe(true);
  });
});
