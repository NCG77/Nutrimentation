import { AuthError, jsonError, requireAuth } from "@/app/lib/serverAuth";
import { checkRateLimit, RateLimitError } from "@/app/lib/rateLimit";
import { BILLING_SKUS } from "@/app/lib/entitlements";
import { getAdminDb } from "@/app/lib/firebaseAdmin";
import { createOrderSchema } from "@/app/lib/validation";

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    await checkRateLimit(`billing:${user.uid}`, 6, 60_000);

    const body = await req.json().catch(() => null);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError("Invalid subscription plan or pack selected.", 400);
    }

    const sku = BILLING_SKUS[parsed.data.sku];
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (!keyId || !keySecret) {
      return jsonError("Payments are not activated yet. Check back soon!", 503);
    }

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: sku.amountPaise,
        currency: "INR",
        receipt: `nm_${user.uid.slice(0, 8)}_${Date.now()}`,
        notes: {
          uid: user.uid,
          sku: sku.id,
        },
      }),
    });

    if (!rzpRes.ok) {
      console.error("[Razorpay create-order] status", rzpRes.status);
      return jsonError("Payment gateway rejected order creation.", 502);
    }

    const order = (await rzpRes.json()) as { id: string; amount: number; currency: string };

    const db = getAdminDb();
    if (db) {
      await db.collection("billing_intents").doc(order.id).set({
        orderId: order.id,
        uid: user.uid,
        sku: sku.id,
        amountPaise: sku.amountPaise,
        status: "created",
        createdAt: new Date().toISOString(),
      });
    }

    return Response.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      skuLabel: sku.label,
    });
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    if (err instanceof RateLimitError) return jsonError(err.message, err.status);
    console.error("[POST /api/billing/create-order]", err);
    return jsonError("Unable to start checkout right now.", 500);
  }
}
