import { describe, expect, it } from "vitest";
import {
  barcodeSchema,
  labelOcrRequestSchema,
  sanitizeFreeText,
} from "../app/lib/validation";

describe("validation schemas", () => {
  it("accepts valid 8-14 digit barcodes and rejects junk", () => {
    expect(barcodeSchema.safeParse("8901063090000").success).toBe(true);
    expect(barcodeSchema.safeParse("1234").success).toBe(false);
    expect(barcodeSchema.safeParse("abc1234567").success).toBe(false);
  });

  it("sanitizes control characters and trims custom concerns", () => {
    expect(sanitizeFreeText("  high\n\nBP\u0000note  ", 20)).toBe("high BP note");
    expect(sanitizeFreeText("x".repeat(400), 300).length).toBe(300);
  });

  it("rejects oversized OCR payloads and >2 images", () => {
    const huge = "a".repeat(3_000_000);
    expect(
      labelOcrRequestSchema.safeParse({
        images: [{ mimeType: "image/jpeg", base64Data: huge }],
      }).success
    ).toBe(false);

    const small = "a".repeat(200);
    expect(
      labelOcrRequestSchema.safeParse({
        images: [
          { mimeType: "image/jpeg", base64Data: small },
          { mimeType: "image/jpeg", base64Data: small },
          { mimeType: "image/jpeg", base64Data: small },
        ],
      }).success
    ).toBe(false);
  });
});
