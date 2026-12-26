import { FieldValue } from "firebase-admin/firestore";
import { AuthError, jsonError, requireAuth } from "@/app/lib/serverAuth";
import { checkRateLimit, RateLimitError } from "@/app/lib/rateLimit";
import { getAdminDb } from "@/app/lib/firebaseAdmin";
import { scoreProduct } from "@/app/lib/scoring";
import { manualProductSubmissionSchema } from "@/app/lib/validation";
import { ProductRecord } from "@/app/lib/types";

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    await checkRateLimit(`submit:${user.uid}`, 10, 60_000);

    const body = await req.json().catch(() => null);
    const parsed = manualProductSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid product details.", 400);
    }

    const d = parsed.data;
    const product: ProductRecord = {
      barcode: d.barcode,
      name: d.name,
      brand: d.brand || "Unknown Brand",
      category: d.category || "Packaged Snack",
      imageUrl: null,
      ingredientsText: d.ingredientsText,
      allergensText: d.allergensText,
      origin: "India",
      nutriments: d.nutriments,
      source: d.shareWithCommunity ? "community-unverified" : "manual-entry",
      confidence: "medium",
      nutritionScoreBase: 50,
      updatedAt: new Date().toISOString(),
    };
    product.nutritionScoreBase = scoreProduct(product, null).score;

    const db = getAdminDb();
    if (db && d.shareWithCommunity) {
      await db.collection("product_submissions").add({
        barcode: d.barcode,
        uid: user.uid,
        submittedData: {
          productName: d.name,
          brand: d.brand,
          category: d.category,
          ingredientsText: d.ingredientsText,
          allergensText: d.allergensText,
          nutriments: d.nutriments,
        },
        status: "pending",
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    return Response.json({
      success: true,
      product,
      queuedForReview: Boolean(db && d.shareWithCommunity),
    });
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    if (err instanceof RateLimitError) return jsonError(err.message, err.status);
    console.error("[POST /api/products/submit]", err);
    return jsonError("Could not save product submission.", 500);
  }
}
