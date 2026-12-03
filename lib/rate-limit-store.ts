import "server-only";

import { createHash } from "node:crypto";

import { adminDb } from "@/firebase/admin";
import {
  createRateLimiter,
  evaluateWindow,
  type RateLimitResult,
} from "@/lib/rate-limit";

export const RATE_LIMIT_COLLECTION = "rateLimits";

export interface DistributedRateLimiter {
  check(key: string, now?: number): Promise<RateLimitResult>;
}

/**
 * Firestore document id for a (limiter name, key) pair. Hashed so raw user
 * input (which may contain "/" or be very long) is never used as an id and the
 * key is not readable from the console.
 */
export function rateLimitDocId(name: string, key: string): string {
  return createHash("sha256").update(`${name}\u0000${key}`).digest("hex");
}

/**
 * Sliding-window limiter shared by every server instance.
 *
 * One document per (name, key) in `rateLimits` holds the recent hit timestamps
 * (at most `limit` of them) and `expiresAt`, which a Firestore TTL policy uses
 * to delete idle documents. The read-decide-write runs in a transaction, so
 * concurrent requests cannot both take the last slot. Only single-document
 * reads and writes are used, so no composite index is needed.
 *
 * Failure policy: if Firestore is unreachable or the transaction fails, the
 * check fails OPEN to a per-instance in-memory limiter with the same limits. An
 * outage never blocks users, but abuse is still slowed on each instance.
 */
export function createDistributedRateLimiter(options: {
  name: string;
  limit: number;
  windowMs: number;
}): DistributedRateLimiter {
  const { name, limit, windowMs } = options;
  const fallback = createRateLimiter({ limit, windowMs });

  return {
    async check(key, now = Date.now()) {
      try {
        const db = adminDb();
        const reference = db
          .collection(RATE_LIMIT_COLLECTION)
          .doc(rateLimitDocId(name, key));

        return await db.runTransaction(
          async (transaction) => {
            const snapshot = await transaction.get(reference);
            const stored = snapshot.exists ? snapshot.data()?.hits : undefined;
            const decision = evaluateWindow(
              Array.isArray(stored) ? stored : [],
              now,
              limit,
              windowMs
            );

            if (decision.ok) {
              transaction.set(reference, {
                name,
                hits: decision.hits,
                // Firestore TTL deletes the document once the window is over.
                expiresAt: new Date(now + windowMs),
              });
            }

            return { ok: decision.ok, retryAfterMs: decision.retryAfterMs };
          },
          { maxAttempts: 3 }
        );
      } catch (error) {
        // Generic message only: never log the key or the user id.
        console.error(
          `Rate limiter "${name}" could not reach Firestore; using in-memory fallback:`,
          error instanceof Error ? error.name : "unknown error"
        );
        return fallback.check(key, now);
      }
    },
  };
}
