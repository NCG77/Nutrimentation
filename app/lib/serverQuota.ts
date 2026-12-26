import { getAdminDb } from "./firebaseAdmin";
import {
  currentMonthKey,
  evaluateQuotaDecision,
  resolveActivePlan,
} from "./entitlements";
import { PlanId, UserUsage } from "./types";

export class QuotaError extends Error {
  status = 402;
  resource: "ai" | "ocr";
  limit: number;
  used: number;
  constructor(resource: "ai" | "ocr", used: number, limit: number) {
    super(
      resource === "ai"
        ? `Monthly AI story limit reached (${used}/${limit}). Upgrade to Care+ (₹49/mo) for more!`
        : `Monthly label snap limit reached (${used}/${limit}). Upgrade or grab a ₹29 snap pack!`
    );
    this.resource = resource;
    this.used = used;
    this.limit = limit;
  }
}

export class ConsentError extends Error {
  status = 403;
  constructor() {
    super("AI processing consent is turned off in your Profile settings.");
  }
}

export async function consumeQuota(
  uid: string,
  resource: "ai" | "ocr",
  opts: { requireAiConsent?: boolean } = {}
): Promise<{ plan: PlanId; remaining: number; usedCredit: boolean }> {
  const db = getAdminDb();
  if (!db) {
    return { plan: "free", remaining: 0, usedCredit: false };
  }

  const userRef = db.collection("users").doc(uid);
  const monthKey = currentMonthKey();

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(userRef);
    const data = snap.exists ? snap.data() : undefined;

    if (opts.requireAiConsent && data?.consent?.aiProcessing === false) {
      throw new ConsentError();
    }

    const activePlan = resolveActivePlan(
      data?.plan as PlanId | undefined,
      data?.planExpiresAt ? String(data.planExpiresAt) : null
    );
    const existingUsage: UserUsage =
      data?.usage && data.usage.monthKey === monthKey
        ? {
            monthKey,
            aiSummaries: Number(data.usage.aiSummaries ?? 0),
            ocrScans: Number(data.usage.ocrScans ?? 0),
            extraOcrCredits: Number(data.usage.extraOcrCredits ?? 0),
          }
        : {
            monthKey,
            aiSummaries: 0,
            ocrScans: 0,
            extraOcrCredits: Number(data?.usage?.extraOcrCredits ?? 0),
          };

    const decision = evaluateQuotaDecision(activePlan, existingUsage, resource, monthKey);
    if (!decision.allowed) {
      throw new QuotaError(resource, decision.used, decision.limit);
    }

    const updatedUsage: UserUsage = { ...existingUsage };
    if (resource === "ai") {
      updatedUsage.aiSummaries += 1;
    } else if (decision.useExtraCredit) {
      updatedUsage.extraOcrCredits = Math.max(0, updatedUsage.extraOcrCredits - 1);
    } else {
      updatedUsage.ocrScans += 1;
    }

    if (snap.exists) {
      tx.update(userRef, { usage: updatedUsage });
    } else {
      tx.set(
        userRef,
        {
          plan: "free",
          planExpiresAt: null,
          razorpayCustomerId: null,
          onboardingComplete: false,
          usage: updatedUsage,
          createdAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }

    return {
      plan: activePlan,
      remaining: Math.max(0, decision.remaining - 1),
      usedCredit: decision.useExtraCredit,
    };
  });
}

export async function getUserEntitlementSnapshot(uid: string): Promise<{
  plan: PlanId;
  usage: UserUsage;
}> {
  const db = getAdminDb();
  const monthKey = currentMonthKey();
  const defaultUsage: UserUsage = {
    monthKey,
    aiSummaries: 0,
    ocrScans: 0,
    extraOcrCredits: 0,
  };
  if (!db) return { plan: "free", usage: defaultUsage };

  const snap = await db.collection("users").doc(uid).get();
  if (!snap.exists) return { plan: "free", usage: defaultUsage };
  const data = snap.data();
  const plan = resolveActivePlan(data?.plan as PlanId | undefined, data?.planExpiresAt ?? null);
  const usage: UserUsage =
    data?.usage && data.usage.monthKey === monthKey
      ? {
          monthKey,
          aiSummaries: Number(data.usage.aiSummaries ?? 0),
          ocrScans: Number(data.usage.ocrScans ?? 0),
          extraOcrCredits: Number(data.usage.extraOcrCredits ?? 0),
        }
      : { ...defaultUsage, extraOcrCredits: Number(data?.usage?.extraOcrCredits ?? 0) };
  return { plan, usage };
}
