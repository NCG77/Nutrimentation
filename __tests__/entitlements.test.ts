import { describe, expect, it } from "vitest";
import {
  BILLING_SKUS,
  evaluateQuotaDecision,
  resolveActivePlan,
} from "../app/lib/entitlements";

describe("entitlements & quotas", () => {
  it("keeps ₹49/mo Care+ and ₹29 OCR pack pricing accurate", () => {
    expect(BILLING_SKUS.care_plus_monthly.amountPaise).toBe(4900);
    expect(BILLING_SKUS.care_plus_annual.amountPaise).toBe(39900);
    expect(BILLING_SKUS.family_shield_monthly.amountPaise).toBe(9900);
    expect(BILLING_SKUS.ocr_pack_15.amountPaise).toBe(2900);
  });

  it("falls back to free when plan is expired", () => {
    expect(resolveActivePlan("care_plus", "2025-01-01T00:00:00.000Z", new Date("2026-12-25"))).toBe("free");
    expect(resolveActivePlan("care_plus", "2027-01-01T00:00:00.000Z", new Date("2026-12-25"))).toBe("care_plus");
  });

  it("enforces free AI summary limit of 5 and rolls over on new month", () => {
    const blocked = evaluateQuotaDecision(
      "free",
      { monthKey: "2026-12", aiSummaries: 5, ocrScans: 0, extraOcrCredits: 0 },
      "ai",
      "2026-12"
    );
    expect(blocked.allowed).toBe(false);

    const rolled = evaluateQuotaDecision(
      "free",
      { monthKey: "2026-11", aiSummaries: 5, ocrScans: 2, extraOcrCredits: 3 },
      "ai",
      "2026-12"
    );
    expect(rolled.allowed).toBe(true);
    expect(rolled.remaining).toBe(5);
  });

  it("spends extra OCR credits after monthly free allowance runs out", () => {
    const decision = evaluateQuotaDecision(
      "free",
      { monthKey: "2026-12", aiSummaries: 0, ocrScans: 2, extraOcrCredits: 4 },
      "ocr",
      "2026-12"
    );
    expect(decision.allowed).toBe(true);
    expect(decision.useExtraCredit).toBe(true);
    expect(decision.remaining).toBe(4);
  });
});
