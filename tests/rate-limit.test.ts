import { describe, expect, it } from "vitest";

import { createRateLimiter } from "@/lib/rate-limit";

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
