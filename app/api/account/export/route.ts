import { AuthError, jsonError, requireAuth } from "@/app/lib/serverAuth";
import { getAdminDb } from "@/app/lib/firebaseAdmin";

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    const db = getAdminDb();
    if (!db) return jsonError("Database unavailable.", 503);

    const userRef = db.collection("users").doc(user.uid);
    const [accountSnap, profilesSnap, scansSnap] = await Promise.all([
      userRef.get(),
      userRef.collection("profiles").get(),
      userRef.collection("scans").get(),
    ]);

    return Response.json({
      success: true,
      exportedAt: new Date().toISOString(),
      account: accountSnap.exists ? accountSnap.data() : null,
      profiles: profilesSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      scans: scansSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
    });
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    console.error("[POST /api/account/export]", err);
    return jsonError("Could not export account data.", 500);
  }
}
