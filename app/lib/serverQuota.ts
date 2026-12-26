import { getAdminDb } from "./firebaseAdmin";
import {
  currentMonthKey,
  evaluateQuotaDecision,
  resolveActivePlan,
} from "./entitlements";
import { PlanId, UserUsage } from "./types";

export class QuotaError extends Error {
  status = 402;
  resource: "ai" | "ocr" | "byok";
  limit: number;
  used: number;
  constructor(resource: "ai" | "ocr" | "byok", used: number, limit: number) {
    super(
      resource === "byok"
        ? `You reached ${limit} free own-key scans this month (${used}/${limit}). Upgrade to Care+ (₹49/mo) to unlock more!`
        : resource === "ai"
          ? `Monthly smart story limit reached (${used}/${limit}). Upgrade to Care+ (₹49/mo) for 300/mo!`
          : `Monthly label photo limit reached (${used}/${limit}). Upgrade or grab 30 snaps for ₹29!`
    );
    this.resource = resource;
    this.used = used;
    this.limit = limit;
  }
}

export class ConsentError extends Error {
  status = 403;
  constructor() {
    super("Personalized story consent is turned off in your Profile settings.");
  }
}

export async function consumeQuota(
  uid: string,
  resource: "ai" | "ocr" | "byok",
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
            byokScans: Number(data.usage.byokScans ?? 0),
          }
        : {
            monthKey,
            aiSummaries: 0,
            ocrScans: 0,
            extraOcrCredits: Number(data?.usage?.extraOcrCredits ?? 0),
            byokScans: 0,
          };

    const decision = evaluateQuotaDecision(activePlan, existingUsage, resource, monthKey);
    if (!decision.allowed) {
      throw new QuotaError(resource, decision.used, decision.limit);
    }

    const updatedUsage: UserUsage = { ...existingUsage };
    if (resource === "byok") {
      updatedUsage.byokScans = (updatedUsage.byokScans ?? 0) + 1;
    } else if (resource === "ai") {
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

/**
 * Refunds a single consumed quota unit when upstream processing fails.
 * Best-effort and never throws so the original error is preserved.
 */
export async function refundQuota(
  uid: string,
  resource: "ai" | "ocr" | "byok",
  usedCredit = false
): Promise<void> {
  const db = getAdminDb();
  if (!db) return;

  const userRef = db.collection("users").doc(uid);
  const monthKey = currentMonthKey();

  try {
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists) return;
      const usage = snap.data()?.usage;
      if (!usage || usage.monthKey !== monthKey) return;

      const updated: UserUsage = {
        monthKey,
        aiSummaries: Number(usage.aiSummaries ?? 0),
        ocrScans: Number(usage.ocrScans ?? 0),
        extraOcrCredits: Number(usage.extraOcrCredits ?? 0),
        byokScans: Number(usage.byokScans ?? 0),
      };

      if (resource === "byok") {
        updated.byokScans = Math.max(0, (updated.byokScans ?? 0) - 1);
      } else if (resource === "ai") {
        updated.aiSummaries = Math.max(0, updated.aiSummaries - 1);
      } else if (usedCredit) {
        updated.extraOcrCredits += 1;
      } else {
        updated.ocrScans = Math.max(0, updated.ocrScans - 1);
      }

      tx.update(userRef, { usage: updated });
    });
  } catch {
    // Best effort refund
  }
}
