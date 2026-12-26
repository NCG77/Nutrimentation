import { describe, expect, it } from "vitest";
import crypto from "crypto";
import { verifyRazorpaySignature } from "../app/lib/webhookSignature";

describe("verifyRazorpaySignature", () => {
  const secret = "test_webhook_secret_123";
  const body = JSON.stringify({ event: "payment.captured", id: "pay_123" });
  const validSig = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");

  it("accepts a valid HMAC-SHA256 signature", () => {
    expect(verifyRazorpaySignature(body, validSig, secret)).toBe(true);
  });

  it("rejects tampered body, wrong signature, or missing secret", () => {
    expect(verifyRazorpaySignature(body + " ", validSig, secret)).toBe(false);
    expect(verifyRazorpaySignature(body, "deadbeef", secret)).toBe(false);
    expect(verifyRazorpaySignature(body, validSig, undefined)).toBe(false);
    expect(verifyRazorpaySignature(body, null, secret)).toBe(false);
  });
});
