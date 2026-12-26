import { AuthError, jsonError, requireAuth } from "@/app/lib/serverAuth";
import { getAdminAuth, getAdminDb } from "@/app/lib/firebaseAdmin";

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    const db = getAdminDb();
    const adminAuth = await getAdminAuth();
    if (!db || !adminAuth) return jsonError("Server account service unavailable.", 503);

    const userRef = db.collection("users").doc(user.uid);
    const [profilesSnap, scansSnap, sessionsSnap] = await Promise.all([
      userRef.collection("profiles").get(),
      userRef.collection("scans").get(),
      userRef.collection("sessions").get(),
    ]);

    const batch = db.batch();
    profilesSnap.docs.forEach((d) => batch.delete(d.ref));
    scansSnap.docs.forEach((d) => batch.delete(d.ref));
    sessionsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(userRef);
    await batch.commit();

    await adminAuth.deleteUser(user.uid);

    return Response.json({ success: true, deleted: true });
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    console.error("[POST /api/account/delete]", err);
    return jsonError("Could not delete account right now.", 500);
  }
}
