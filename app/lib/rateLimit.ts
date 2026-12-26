import { getAdminDb } from "./firebaseAdmin";

export class RateLimitError extends Error {
  status = 429;
  retryAfterSec: number;
  constructor(retryAfterSec = 60) {
    super("You are scanning very fast! Please wait a moment and try again.");
    this.retryAfterSec = retryAfterSec;
  }
}

/**
 * Atomic per-user sliding-window rate limiter backed by Firestore transactions.
 * Keeps operating cost at ₹0 within Firebase Spark limits (no extra Redis service needed).
 */
export async function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs = 60_000
): Promise<void> {
  const db = getAdminDb();
  if (!db) return;

  const ref = db.collection("rate_limits").doc(bucketKey.replace(/[^a-zA-Z0-9:_-]/g, "_"));
  const now = Date.now();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : null;
    const windowStart = typeof data?.windowStart === "number" ? data.windowStart : 0;
    const count = typeof data?.count === "number" ? data.count : 0;

    if (now - windowStart > windowMs) {
      tx.set(ref, { windowStart: now, count: 1, expiresAt: new Date(now + windowMs * 2) });
      return;
    }

    if (count >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
      throw new RateLimitError(retryAfterSec);
    }

    tx.update(ref, { count: count + 1, expiresAt: new Date(now + windowMs * 2) });
  });
}
