import { getAdminDb, getAdminProjectId } from "./firebaseAdmin";

export interface AuthenticatedUser {
  uid: string;
  email: string | null;
  authTime: number;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

const FIREBASE_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

let jwksResolver: Awaited<ReturnType<typeof loadJwks>> | null = null;

async function loadJwks() {
  const { createRemoteJWKSet } = await import("jose");
  return createRemoteJWKSet(new URL(FIREBASE_JWKS_URL));
}

async function getJwks() {
  if (!jwksResolver) {
    jwksResolver = await loadJwks();
  }
  return jwksResolver;
}

// Short in-memory TTL cache for revocation cutoffs to avoid extra Firestore reads
const revocationCache = new Map<string, { revokedBeforeSec: number; fetchedAt: number }>();
const REVOCATION_CACHE_TTL_MS = 60_000;

export function clearRevocationCache(uid?: string): void {
  if (uid) revocationCache.delete(uid);
  else revocationCache.clear();
}

export function validateFirebaseTokenClaims(
  payload: Record<string, unknown>,
  projectId: string,
  nowSec = Math.floor(Date.now() / 1000)
): AuthenticatedUser {
  const expectedIss = `https://securetoken.google.com/${projectId}`;
  const iss = typeof payload.iss === "string" ? payload.iss : "";
  const aud = typeof payload.aud === "string" ? payload.aud : "";
  const sub = typeof payload.sub === "string" ? payload.sub : "";
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  const iat = typeof payload.iat === "number" ? payload.iat : 0;
  const authTime = typeof payload.auth_time === "number" ? payload.auth_time : iat;

  if (iss !== expectedIss) {
    throw new AuthError("Invalid session issuer. Please sign in again.", 401);
  }
  if (aud !== projectId) {
    throw new AuthError("Invalid session audience. Please sign in again.", 401);
  }
  if (!sub || sub.length > 128) {
    throw new AuthError("Invalid session subject. Please sign in again.", 401);
  }
  if (exp <= nowSec) {
    throw new AuthError("Your session expired. Please sign in again.", 401);
  }
  if (iat > nowSec + 300) {
    throw new AuthError("Invalid session timestamp. Please sign in again.", 401);
  }
  return {
    uid: sub,
    email: typeof payload.email === "string" ? payload.email : null,
    authTime,
  };
}

export function isAuthTimeRevoked(authTimeSec: number, revokedBeforeSec: number): boolean {
  if (!revokedBeforeSec || revokedBeforeSec <= 0) return false;
  return authTimeSec < revokedBeforeSec;
}

async function getRevokedBeforeSec(uid: string): Promise<number> {
  const cached = revocationCache.get(uid);
  if (cached && Date.now() - cached.fetchedAt < REVOCATION_CACHE_TTL_MS) {
    return cached.revokedBeforeSec;
  }
  const db = getAdminDb();
  if (!db) return 0;
  try {
    const snap = await db.collection("users").doc(uid).get();
    const raw = snap.exists ? snap.data()?.tokensRevokedBefore : null;
    let sec = 0;
    if (typeof raw === "number") sec = raw;
    else if (typeof raw === "string") {
      const parsed = Date.parse(raw);
      if (Number.isFinite(parsed)) sec = Math.floor(parsed / 1000);
    } else if (raw && typeof raw === "object" && "seconds" in raw && typeof raw.seconds === "number") {
      sec = raw.seconds;
    }
    revocationCache.set(uid, { revokedBeforeSec: sec, fetchedAt: Date.now() });
    return sec;
  } catch {
    return 0;
  }
}

/**
 * Verifies Firebase ID tokens directly using dynamic `jose` ESM import against
 * Google's official JWKS endpoint — zero `firebase-admin/auth` / `jwks-rsa` CJS crash.
 * Also checks per-user session revocation cutoff.
 */
export async function requireAuth(req: Request): Promise<AuthenticatedUser> {
  const header = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!header || !header.startsWith("Bearer ")) {
    throw new AuthError("Authentication required.", 401);
  }
  const token = header.slice("Bearer ".length).trim();
  if (!token) {
    throw new AuthError("Authentication token missing.", 401);
  }

  const projectId = getAdminProjectId();
  if (!projectId) {
    throw new AuthError("Server authentication is not configured.", 503);
  }

  try {
    const { jwtVerify } = await import("jose");
    const jwks = await getJwks();
    const { payload } = await jwtVerify(token, jwks, {
      algorithms: ["RS256"],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });

    const user = validateFirebaseTokenClaims(payload as Record<string, unknown>, projectId);

    const revokedBefore = await getRevokedBeforeSec(user.uid);
    if (isAuthTimeRevoked(user.authTime, revokedBefore)) {
      throw new AuthError("This device was signed out. Please sign in again.", 401);
    }

    return user;
  } catch (err) {
    if (err instanceof AuthError) throw err;
    throw new AuthError("Invalid or expired session. Please sign in again.", 401);
  }
}

export function jsonError(message: string, status: number, extra?: Record<string, unknown>) {
  return Response.json(
    {
      success: false,
      error: message,
      ...extra,
    },
    { status }
  );
}
