import { z } from "zod";
import { AuthError, jsonError, requireAuth } from "@/app/lib/serverAuth";
import { getAdminDb } from "@/app/lib/firebaseAdmin";
import { describeDevice } from "@/app/lib/sessionManager";
import { checkRateLimit, RateLimitError } from "@/app/lib/rateLimit";

const registerSchema = z.object({
  sessionId: z.string().trim().regex(/^[a-zA-Z0-9_-]{8,80}$/),
});

export async function GET(req: Request) {
  try {
    const user = await requireAuth(req);
    const db = getAdminDb();
    if (!db) return Response.json({ success: true, sessions: [] });

    const snap = await db
      .collection("users")
      .doc(user.uid)
      .collection("sessions")
      .orderBy("lastSeenAt", "desc")
      .limit(12)
      .get();

    return Response.json({
      success: true,
      sessions: snap.docs.map((d) => ({
        id: d.id,
        label: String(d.data().label || "Device"),
        createdAt: String(d.data().createdAt || ""),
        lastSeenAt: String(d.data().lastSeenAt || ""),
        revoked: Boolean(d.data().revoked),
      })),
    });
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    console.error("[GET /api/auth/session]", err);
    return jsonError("Could not load active sessions.", 500);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    await checkRateLimit(`session:${user.uid}`, 20, 60_000);
    const body = await req.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid device session ID.", 400);
    }

    const db = getAdminDb();
    if (!db) return Response.json({ success: true });

    const now = new Date().toISOString();
    const label = describeDevice(req.headers.get("user-agent") || "");
    const ref = db
      .collection("users")
      .doc(user.uid)
      .collection("sessions")
      .doc(parsed.data.sessionId);

    const existing = await ref.get();
    await ref.set(
      {
        label,
        lastSeenAt: now,
        createdAt: existing.exists ? existing.data()?.createdAt || now : now,
        revoked: false,
      },
      { merge: true }
    );

    return Response.json({ success: true, sessionId: parsed.data.sessionId, label });
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    if (err instanceof RateLimitError) return jsonError(err.message, err.status);
    console.error("[POST /api/auth/session]", err);
    return jsonError("Could not register device session.", 500);
  }
}
