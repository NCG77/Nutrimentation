import { getAdminAuth } from "./firebaseAdmin";

export interface AuthenticatedUser {
  uid: string;
  email: string | null;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

/**
 * Verifies the Firebase ID token from the Authorization Bearer header.
 * Fails closed (401/503) if token is missing, invalid, or Admin SDK is unconfigured.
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

  const adminAuth = getAdminAuth();
  if (!adminAuth) {
    throw new AuthError("Server authentication is not configured.", 503);
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
    };
  } catch {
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
