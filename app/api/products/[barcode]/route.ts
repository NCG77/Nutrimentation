import { AuthError, jsonError, requireAuth } from "@/app/lib/serverAuth";
import { checkRateLimit, RateLimitError } from "@/app/lib/rateLimit";
import { fetchHigherScoringSwaps, lookupProductByBarcode } from "@/app/lib/productLookup";
import { barcodeSchema } from "@/app/lib/validation";

export async function GET(
  req: Request,
  context: { params: Promise<{ barcode: string }> }
) {
  try {
    const user = await requireAuth(req);
    await checkRateLimit(`product:${user.uid}`, 30, 60_000);

    const { barcode: rawBarcode } = await context.params;
    const parsed = barcodeSchema.safeParse(rawBarcode);
    if (!parsed.success) {
      return jsonError("Please enter a valid 8–14 digit barcode.", 400);
    }

    const product = await lookupProductByBarcode(parsed.data);
    if (!product) {
      return Response.json(
        {
          success: true,
          found: false,
          reason: "not_in_catalog",
          suggestOcr: true,
          barcode: parsed.data,
        },
        { status: 404 }
      );
    }

    const swaps = await fetchHigherScoringSwaps(
      product.category,
      product.barcode,
      product.nutritionScoreBase
    );

    return Response.json({
      success: true,
      found: true,
      product,
      swaps,
    });
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    if (err instanceof RateLimitError) {
      return jsonError(err.message, err.status, { retryAfterSec: err.retryAfterSec });
    }
    console.error("[GET /api/products/[barcode]]", err);
    return jsonError("Unable to look up product right now.", 500);
  }
}
