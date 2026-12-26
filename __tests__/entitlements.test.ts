import { describe, expect, it } from "vitest";
import {
  BILLING_SKUS,
  evaluateQuotaDecision,
  PLANS,
  resolveActivePlan,
} from "../app/lib/entitlements";

describe("entitlements & quotas", () => {
  it("keeps ₹49/mo Care+, ₹99/mo Family, and generous 30-read ₹29 pack", () => {
    expect(BILLING_SKUS.care_plus_monthly.amountPaise).toBe(4900);
    expect(BILLING_SKUS.care_plus_annual.amountPaise).toBe(39900);
    expect(BILLING_SKUS.family_shield_monthly.amountPaise).toBe(9900);
    expect(BILLING_SKUS.ocr_pack_15.amountPaise).toBe(2900);
    expect(BILLING_SKUS.ocr_pack_15.ocrCredits).toBe(30);
    expect(PLANS.free.monthlyAiSummaries).toBe(30);
    expect(PLANS.free.monthlyOcrScans).toBe(10);
    expect(PLANS.free.monthlyByokScans).toBe(100);
  });

  it("falls back to free when plan is expired", () => {
    expect(resolveActivePlan("care_plus", "2025-01-01T00:00:00.000Z", new Date("2026-12-25"))).toBe("free");
    expect(resolveActivePlan("care_plus", "2027-01-01T00:00:00.000Z", new Date("2026-12-25"))).toBe("care_plus");
  });

  it("enforces generous free smart-story limit of 30 and rolls over on new month", () => {
    const blocked = evaluateQuotaDecision(
      "free",
      { monthKey: "2026-12", aiSummaries: 30, ocrScans: 0, extraOcrCredits: 0 },
      "ai",
      "2026-12"
    );
    expect(blocked.allowed).toBe(false);

    const rolled = evaluateQuotaDecision(
      "free",
      { monthKey: "2026-11", aiSummaries: 30, ocrScans: 10, extraOcrCredits: 3, byokScans: 100 },
      "ai",
      "2026-12"
    );
    expect(rolled.allowed).toBe(true);
    expect(rolled.remaining).toBe(30);
  });

  it("enforces 100/month free BYOK cap and blocks #101", () => {
    const ok = evaluateQuotaDecision(
      "free",
      { monthKey: "2026-12", aiSummaries: 0, ocrScans: 0, extraOcrCredits: 0, byokScans: 99 },
      "byok",
      "2026-12"
    );
    expect(ok.allowed).toBe(true);
    expect(ok.remaining).toBe(1);

    const blocked = evaluateQuotaDecision(
      "free",
      { monthKey: "2026-12", aiSummaries: 0, ocrScans: 0, extraOcrCredits: 0, byokScans: 100 },
      "byok",
      "2026-12"
    );
    expect(blocked.allowed).toBe(false);
  });

  it("spends extra label-photo credits after monthly free allowance runs out", () => {
    const decision = evaluateQuotaDecision(
      "free",
      { monthKey: "2026-12", aiSummaries: 0, ocrScans: 10, extraOcrCredits: 4 },
      "ocr",
      "2026-12"
    );
    expect(decision.allowed).toBe(true);
    expect(decision.useExtraCredit).toBe(true);
    expect(decision.remaining).toBe(4);
  });
});
