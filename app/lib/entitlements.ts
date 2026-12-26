import { PlanId, UserUsage } from "./types";

export interface PlanConfig {
  id: PlanId;
  name: string;
  tagline: string;
  monthlyPriceInr: number;
  annualPriceInr: number;
  maxProfiles: number;
  monthlyAiSummaries: number;
  monthlyOcrScans: number;
  monthlyByokScans: number;
  historyLimit: number;
  canCompare: boolean;
  cleanExport: boolean;
}

export const PLANS: Record<PlanId, PlanConfig> = {
  free: {
    id: "free",
    name: "Free Explorer",
    tagline: "Generous daily checks — safety always free",
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    maxProfiles: 1,
    monthlyAiSummaries: 30,
    monthlyOcrScans: 10,
    monthlyByokScans: 100,
    historyLimit: 30,
    canCompare: false,
    cleanExport: false,
  },
  care_plus: {
    id: "care_plus",
    name: "Care+ Personal",
    tagline: "Pocket nutrition buddy for daily shopping",
    monthlyPriceInr: 49,
    annualPriceInr: 399,
    maxProfiles: 1,
    monthlyAiSummaries: 300,
    monthlyOcrScans: 60,
    monthlyByokScans: 500,
    historyLimit: 500,
    canCompare: true,
    cleanExport: true,
  },
  family_shield: {
    id: "family_shield",
    name: "Family Shield",
    tagline: "Protect parents, kids & allergies together",
    monthlyPriceInr: 99,
    annualPriceInr: 699,
    maxProfiles: 5,
    monthlyAiSummaries: 600,
    monthlyOcrScans: 120,
    monthlyByokScans: 1000,
    historyLimit: 2000,
    canCompare: true,
    cleanExport: true,
  },
  pro: {
    id: "pro",
    name: "Dietitian Pro",
    tagline: "For independent coaches & nutritionists (coming soon)",
    monthlyPriceInr: 499,
    annualPriceInr: 4999,
    maxProfiles: 50,
    monthlyAiSummaries: 2000,
    monthlyOcrScans: 300,
    monthlyByokScans: 3000,
    historyLimit: 5000,
    canCompare: true,
    cleanExport: true,
  },
};

export interface BillingSku {
  id:
    | "care_plus_monthly"
    | "care_plus_annual"
    | "family_shield_monthly"
    | "family_shield_annual"
    | "ocr_pack_15";
  label: string;
  amountPaise: number;
  amountInr: number;
  kind: "plan" | "credits";
  plan?: PlanId;
  durationDays?: number;
  ocrCredits?: number;
}

export const BILLING_SKUS: Record<BillingSku["id"], BillingSku> = {
  care_plus_monthly: {
    id: "care_plus_monthly",
    label: "Care+ Personal — 1 Month",
    amountPaise: 4900,
    amountInr: 49,
    kind: "plan",
    plan: "care_plus",
    durationDays: 31,
  },
  care_plus_annual: {
    id: "care_plus_annual",
    label: "Care+ Personal — 1 Year",
    amountPaise: 39900,
    amountInr: 399,
    kind: "plan",
    plan: "care_plus",
    durationDays: 366,
  },
  family_shield_monthly: {
    id: "family_shield_monthly",
    label: "Family Shield — 1 Month",
    amountPaise: 9900,
    amountInr: 99,
    kind: "plan",
    plan: "family_shield",
    durationDays: 31,
  },
  family_shield_annual: {
    id: "family_shield_annual",
    label: "Family Shield — 1 Year",
    amountPaise: 69900,
    amountInr: 699,
    kind: "plan",
    plan: "family_shield",
    durationDays: 366,
  },
  ocr_pack_15: {
    id: "ocr_pack_15",
    label: "30 Label Photo Reads Pack",
    amountPaise: 2900,
    amountInr: 29,
    kind: "credits",
    ocrCredits: 30,
  },
};

export function currentMonthKey(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function resolveActivePlan(
  plan: PlanId | undefined,
  planExpiresAt: string | null | undefined,
  now = new Date()
): PlanId {
  if (!plan || plan === "free") return "free";
  if (!planExpiresAt) return "free";
  const expiry = new Date(planExpiresAt);
  if (Number.isNaN(expiry.getTime()) || expiry.getTime() < now.getTime()) {
    return "free";
  }
  return plan;
}

export function evaluateQuotaDecision(
  planId: PlanId,
  usage: UserUsage | undefined,
  resource: "ai" | "ocr" | "byok",
  monthKey = currentMonthKey()
): {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  useExtraCredit: boolean;
} {
  const config = PLANS[planId] ?? PLANS.free;
  const normalizedUsage: UserUsage =
    usage && usage.monthKey === monthKey
      ? {
          monthKey,
          aiSummaries: usage.aiSummaries ?? 0,
          ocrScans: usage.ocrScans ?? 0,
          extraOcrCredits: usage.extraOcrCredits ?? 0,
          byokScans: usage.byokScans ?? 0,
        }
      : {
          monthKey,
          aiSummaries: 0,
          ocrScans: 0,
          extraOcrCredits: usage?.extraOcrCredits ?? 0,
          byokScans: 0,
        };

  if (resource === "byok") {
    const limit = config.monthlyByokScans;
    const used = normalizedUsage.byokScans ?? 0;
    const remaining = Math.max(0, limit - used);
    return { allowed: used < limit, used, limit, remaining, useExtraCredit: false };
  }

  if (resource === "ai") {
    const limit = config.monthlyAiSummaries;
    const used = normalizedUsage.aiSummaries;
    const remaining = Math.max(0, limit - used);
    return { allowed: used < limit, used, limit, remaining, useExtraCredit: false };
  }

  const limit = config.monthlyOcrScans;
  const used = normalizedUsage.ocrScans;
  if (used < limit) {
    return {
      allowed: true,
      used,
      limit,
      remaining: Math.max(0, limit - used) + normalizedUsage.extraOcrCredits,
      useExtraCredit: false,
    };
  }
  if (normalizedUsage.extraOcrCredits > 0) {
    return {
      allowed: true,
      used,
      limit,
      remaining: normalizedUsage.extraOcrCredits,
      useExtraCredit: true,
    };
  }
  return { allowed: false, used, limit, remaining: 0, useExtraCredit: false };
}
