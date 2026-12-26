import { describe, expect, it } from "vitest";
import {
  isAuthTimeRevoked,
  validateFirebaseTokenClaims,
} from "../app/lib/serverAuth";

describe("serverAuth JWT claim verification", () => {
  const projectId = "nutrimentation-test";
  const now = 1_800_000_000;
  const validPayload = {
    iss: `https://securetoken.google.com/${projectId}`,
    aud: projectId,
    sub: "uid_abc123",
    email: "dev@example.com",
    iat: now - 60,
    auth_time: now - 120,
    exp: now + 3000,
  };

  it("accepts valid Firebase ID token claims", () => {
    expect(validateFirebaseTokenClaims(validPayload, projectId, now)).toEqual({
      uid: "uid_abc123",
      email: "dev@example.com",
      authTime: now - 120,
    });
  });

  it("rejects wrong issuer, wrong audience, expired token, or empty sub", () => {
    expect(() =>
      validateFirebaseTokenClaims({ ...validPayload, iss: "https://evil.example" }, projectId, now)
    ).toThrow(/issuer/i);
    expect(() =>
      validateFirebaseTokenClaims({ ...validPayload, aud: "other-project" }, projectId, now)
    ).toThrow(/audience/i);
    expect(() =>
      validateFirebaseTokenClaims({ ...validPayload, exp: now - 1 }, projectId, now)
    ).toThrow(/expired/i);
    expect(() =>
      validateFirebaseTokenClaims({ ...validPayload, sub: "" }, projectId, now)
    ).toThrow(/subject/i);
  });

  it("flags tokens issued before revocation cutoff", () => {
    expect(isAuthTimeRevoked(now - 500, now - 100)).toBe(true);
    expect(isAuthTimeRevoked(now - 50, now - 100)).toBe(false);
    expect(isAuthTimeRevoked(now - 500, 0)).toBe(false);
  });
});
