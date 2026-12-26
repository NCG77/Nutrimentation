import { z } from "zod";
import {
  AuthError,
  clearRevocationCache,
  jsonError,
  requireAuth,
} from "@/app/lib/serverAuth";
import { getAdminAuth, getAdminDb } from "@/app/lib/firebaseAdmin";
import { checkRateLimit, RateLimitError } from "@/app/lib/rateLimit";

const revokeSchema = z.object({
  currentSessionId: z.string().trim().regex(/^[a-zA-Z0-9_-]{8,80}$/).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    await checkRateLimit(`revoke:${user.uid}`, 5, 60_000);
    const body = await req.json().catch(() => ({}));
    const parsed = revokeSchema.safeParse(body);
    const keepId = parsed.success ? parsed.data.currentSessionId : undefined;

    const db = getAdminDb();
    if (!db) return jsonError("Session service unavailable.", 503);

    const revokedAtSec = Math.floor(Date.now() / 1000);
    const userRef = db.collection("users").doc(user.uid);
    const sessionsSnap = await userRef.collection("sessions").get();

    const batch = db.batch();
    sessionsSnap.docs.forEach((docSnap) => {
      if (keepId && docSnap.id === keepId) return;
      batch.update(docSnap.ref, { revoked: true });
    });
    batch.set(userRef, { tokensRevokedBefore: revokedAtSec }, { merge: true });
    await batch.commit();

    clearRevocationCache(user.uid);

    // Also revoke Firebase refresh tokens via lazy Admin Auth when available
    try {
      const adminAuth = await getAdminAuth();
      if (adminAuth) {
        await adminAuth.revokeRefreshTokens(user.uid);
      }
    } catch {
      // Cutoff timestamp above already enforces revocation on API routes
    }

    return Response.json({ success: true, revokedAt: revokedAtSec });
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    if (err instanceof RateLimitError) return jsonError(err.message, err.status);
    console.error("[POST /api/auth/revoke-others]", err);
    return jsonError("Could not sign out other devices right now.", 500);
  }
}
