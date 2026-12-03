import { beforeEach, describe, expect, it, vi } from "vitest";

type Stored = Record<string, unknown>;

/** Minimal Firestore double: documents in a Map, transactions run one at a time. */
const documents = new Map<string, Stored>();
const writes: { path: string; data: Stored }[] = [];
let failTransactions = false;
let failInit = false;
let queue: Promise<unknown> = Promise.resolve();

const fakeDb = {
  collection: (collection: string) => ({
    doc: (id: string) => ({ path: `${collection}/${id}` }),
  }),
  runTransaction: (
    update: (transaction: {
      get: (ref: { path: string }) => Promise<{ exists: boolean; data: () => Stored | undefined }>;
      set: (ref: { path: string }, data: Stored) => void;
    }) => Promise<unknown>
  ) => {
    const run = async () => {
      if (failTransactions) throw new Error("UNAVAILABLE: secret-user-key");
      const pending: { path: string; data: Stored }[] = [];
      const result = await update({
        get: async (ref) => ({
          exists: documents.has(ref.path),
          data: () => documents.get(ref.path),
        }),
        set: (ref, data) => {
          pending.push({ path: ref.path, data });
        },
      });
      for (const write of pending) {
        documents.set(write.path, write.data);
        writes.push(write);
      }
      return result;
    };
    const next = queue.then(run, run);
    queue = next.catch(() => undefined);
    return next;
  },
};

vi.mock("@/firebase/admin", () => ({
  adminDb: () => {
    if (failInit) throw new Error("Firebase Admin is not configured.");
    return fakeDb;
  },
}));

const HOUR = 60 * 60 * 1000;

const load = async (options = { name: "test", limit: 2, windowMs: 1000 }) => {
  const { createDistributedRateLimiter } = await import("@/lib/rate-limit-store");
  return createDistributedRateLimiter(options);
};

describe("createDistributedRateLimiter", () => {
  beforeEach(() => {
    vi.resetModules();
    documents.clear();
    writes.length = 0;
    failTransactions = false;
    failInit = false;
    queue = Promise.resolve();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("allows up to the limit, then blocks with a retry time", async () => {
    const limiter = await load();

    expect((await limiter.check("user", 0)).ok).toBe(true);
    expect((await limiter.check("user", 100)).ok).toBe(true);

    const blocked = await limiter.check("user", 200);
    expect(blocked).toEqual({ ok: false, retryAfterMs: 800 });
  });

  it("allows again once the window has passed", async () => {
    const limiter = await load({ name: "test", limit: 1, windowMs: 1000 });

    expect((await limiter.check("user", 0)).ok).toBe(true);
    expect((await limiter.check("user", 999)).ok).toBe(false);
    expect((await limiter.check("user", 1001)).ok).toBe(true);
  });

  it("does not count blocked requests against the window", async () => {
    const limiter = await load({ name: "test", limit: 1, windowMs: 1000 });

    await limiter.check("user", 0);
    await limiter.check("user", 500); // blocked
    expect((await limiter.check("user", 1001)).ok).toBe(true);
  });

  it("tracks keys independently", async () => {
    const limiter = await load({ name: "test", limit: 1, windowMs: 1000 });

    expect((await limiter.check("a", 0)).ok).toBe(true);
    expect((await limiter.check("b", 0)).ok).toBe(true);
    expect((await limiter.check("a", 1)).ok).toBe(false);
  });

  it("tracks limiter names independently for the same key", async () => {
    const one = await load({ name: "one", limit: 1, windowMs: 1000 });
    const two = await load({ name: "two", limit: 1, windowMs: 1000 });

    expect((await one.check("user", 0)).ok).toBe(true);
    expect((await two.check("user", 0)).ok).toBe(true);
    expect((await one.check("user", 1)).ok).toBe(false);
  });

  it("lets only `limit` of many concurrent requests through", async () => {
    const limiter = await load({ name: "test", limit: 3, windowMs: HOUR });

    const results = await Promise.all(
      Array.from({ length: 10 }, () => limiter.check("user", 5))
    );

    expect(results.filter((result) => result.ok)).toHaveLength(3);
  });

  it("stores under a hashed document id, never the raw key", async () => {
    const limiter = await load();
    const key = "user/with/slashes and spaces-123";

    await limiter.check(key, 0);

    expect(writes).toHaveLength(1);
    const [path] = [writes[0].path];
    expect(path).toMatch(/^rateLimits\/[0-9a-f]{64}$/);
    expect(path).not.toContain("user");
    expect(path).not.toContain("slashes");
    expect(JSON.stringify(writes[0].data)).not.toContain(key);
  });

  it("derives different ids for different keys and names, and the same id for the same pair", async () => {
    const { rateLimitDocId } = await import("@/lib/rate-limit-store");

    expect(rateLimitDocId("a", "k")).toBe(rateLimitDocId("a", "k"));
    expect(rateLimitDocId("a", "k")).not.toBe(rateLimitDocId("a", "k2"));
    expect(rateLimitDocId("a", "k")).not.toBe(rateLimitDocId("b", "k"));
    // A name/key boundary shift must not collide.
    expect(rateLimitDocId("ab", "c")).not.toBe(rateLimitDocId("a", "bc"));
  });

  it("caps the stored timestamps at the limit and sets expiresAt for the TTL policy", async () => {
    const limiter = await load({ name: "test", limit: 3, windowMs: 1000 });

    for (let time = 0; time < 10; time++) await limiter.check("user", time);

    const stored = [...documents.values()][0];
    expect((stored.hits as number[]).length).toBeLessThanOrEqual(3);
    expect(stored.hits).toEqual([0, 1, 2]);
    expect(stored.expiresAt).toEqual(new Date(2 + 1000));
    expect(stored.expiresAt).toBeInstanceOf(Date);
  });

  it("blocks when a stored array is longer than the limit", async () => {
    const limiter = await load({ name: "test", limit: 2, windowMs: 1000 });
    await limiter.check("user", 0);
    const path = [...documents.keys()][0];
    documents.set(path, { hits: [1, 2, 3, 4, 5], expiresAt: new Date(2000) });

    expect((await limiter.check("user", 10)).ok).toBe(false);
  });

  it("treats malformed stored data as empty", async () => {
    const limiter = await load();
    await limiter.check("user", 0);
    const path = [...documents.keys()][0];
    documents.set(path, { hits: "garbage" });

    expect((await limiter.check("user", 10)).ok).toBe(true);
  });

  describe("when Firestore fails", () => {
    it("fails open to an in-memory limiter and logs no key", async () => {
      failTransactions = true;
      const limiter = await load({ name: "test", limit: 2, windowMs: 1000 });

      expect((await limiter.check("secret-user-key", 0)).ok).toBe(true);
      expect(documents.size).toBe(0);

      const logged = JSON.stringify(vi.mocked(console.error).mock.calls);
      expect(logged).not.toContain("secret-user-key");
      expect(logged).toContain("test");
    });

    it("still enforces the limit in memory while Firestore is down", async () => {
      failTransactions = true;
      const limiter = await load({ name: "test", limit: 2, windowMs: 1000 });

      expect((await limiter.check("user", 0)).ok).toBe(true);
      expect((await limiter.check("user", 100)).ok).toBe(true);
      expect(await limiter.check("user", 200)).toEqual({ ok: false, retryAfterMs: 800 });
      expect((await limiter.check("other", 200)).ok).toBe(true);
      expect((await limiter.check("user", 1001)).ok).toBe(true);
    });

    it("fails open when Firestore cannot be initialised at all", async () => {
      failInit = true;
      const { createDistributedRateLimiter } = await import("@/lib/rate-limit-store");
      const limiter = createDistributedRateLimiter({ name: "test", limit: 1, windowMs: 1000 });

      expect((await limiter.check("user", 0)).ok).toBe(true);
      expect((await limiter.check("user", 1)).ok).toBe(false);
    });

    it("returns to Firestore once it recovers", async () => {
      const limiter = await load({ name: "test", limit: 1, windowMs: 1000 });

      failTransactions = true;
      await limiter.check("user", 0);
      failTransactions = false;

      expect((await limiter.check("user", 10)).ok).toBe(true);
      expect(documents.size).toBe(1);
    });
  });
});
