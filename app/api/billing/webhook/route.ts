import { BILLING_SKUS, BillingSku } from "@/app/lib/entitlements";
import { getAdminDb } from "@/app/lib/firebaseAdmin";
import { jsonError } from "@/app/lib/serverAuth";
import { verifyRazorpaySignature } from "@/app/lib/webhookSignature";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature");
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();

    if (!verifyRazorpaySignature(rawBody, signature, secret)) {
      return jsonError("Invalid webhook signature.", 401);
    }

    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            notes?: { uid?: string; sku?: string };
          };
        };
      };
    };

    const eventType = payload.event || "";
    const payment = payload.payload?.payment?.entity;
    if (eventType !== "payment.captured" && eventType !== "order.paid") {
      return Response.json({ received: true, ignored: true });
    }

    const paymentId = payment?.id;
    const orderId = payment?.order_id;
    if (!paymentId || !orderId) {
      return jsonError("Missing payment identifiers.", 400);
    }

    const db = getAdminDb();
    if (!db) return jsonError("Database unavailable.", 503);

    const eventRef = db.collection("billing_events").doc(paymentId);

    await db.runTransaction(async (tx) => {
      const existingEvent = await tx.get(eventRef);
      if (existingEvent.exists) {
        return; // Idempotent no-op
      }

      const intentRef = db.collection("billing_intents").doc(orderId);
      const intentSnap = await tx.get(intentRef);
      const intent = intentSnap.exists ? intentSnap.data() : null;

      const uid = String(intent?.uid || payment?.notes?.uid || "");
      const skuId = String(intent?.sku || payment?.notes?.sku || "") as BillingSku["id"];
      const sku = BILLING_SKUS[skuId];

      if (!uid || !sku) {
        throw new Error("Unmapped billing intent");
      }

      if (typeof payment?.amount === "number" && payment.amount < sku.amountPaise) {
        throw new Error("Underpaid order amount");
      }

      const userRef = db.collection("users").doc(uid);
      const userSnap = await tx.get(userRef);
      const userData = userSnap.exists ? userSnap.data() : {};

      if (sku.kind === "credits" && sku.ocrCredits) {
        const currentCredits = Number(userData?.usage?.extraOcrCredits ?? 0);
        tx.set(
          userRef,
          { usage: { ...(userData?.usage || {}), extraOcrCredits: currentCredits + sku.ocrCredits } },
          { merge: true }
        );
      } else if (sku.kind === "plan" && sku.plan && sku.durationDays) {
        const existingExpiry = userData?.planExpiresAt ? new Date(String(userData.planExpiresAt)).getTime() : 0;
        const baseTime = Math.max(Date.now(), Number.isFinite(existingExpiry) ? existingExpiry : 0);
        const newExpiry = new Date(baseTime + sku.durationDays * 24 * 60 * 60 * 1000).toISOString();
        tx.set(
          userRef,
          { plan: sku.plan, planExpiresAt: newExpiry },
          { merge: true }
        );
      }

      if (intentSnap.exists) {
        tx.update(intentRef, { status: "paid", paymentId, paidAt: new Date().toISOString() });
      }
      tx.set(eventRef, {
        paymentId,
        orderId,
        uid,
        sku: sku.id,
        processedAt: new Date().toISOString(),
      });
    });

    return Response.json({ received: true, ok: true });
  } catch (err) {
    console.error("[POST /api/billing/webhook]", err);
    return jsonError("Webhook processing failed.", 500);
  }
}
