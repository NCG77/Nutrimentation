import { AuthError, jsonError, requireAuth } from "@/app/lib/serverAuth";
import { checkRateLimit, RateLimitError } from "@/app/lib/rateLimit";
import {
  fetchHigherScoringSwaps,
  lookupProductByBarcodeDetailed,
} from "@/app/lib/productLookup";
import { barcodeSchema } from "@/app/lib/validation";

/**
 * Looks up a packaged food product by barcode using the 2-tier catalog lookup
 * (Firestore cache with 30-day TTL, then Open Food Facts API v0) and returns
 * up to 3 higher-scoring swaps in the same category.
 *
 * - Auth header: `Authorization: Bearer <Firebase ID token>` (required)
 * - Rate limit: 30 requests / 60 seconds per authenticated user UID
 * - Path param `barcode`: 8–14 digit numeric string (`barcodeSchema`)
 *
 * Responses:
 * - `200`: `{ success: true, found: true, isStale: boolean, product: ProductRecord, swaps: ProductRecord[] }`
 * - `400`: Invalid barcode format
 * - `401`: Missing, invalid, or revoked auth token
 * - `404`: `{ success: true, found: false, reason: "not_in_catalog", suggestOcr: true, barcode }`
 * - `429`: Rate limit exceeded (`{ error, retryAfterSec }`)
 * - `503`: `{ success: false, found: false, reason: "network_error", suggestOcr: true, barcode, error }`
 * - `500`: Unexpected lookup failure
 */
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

    const result = await lookupProductByBarcodeDetailed(parsed.data);
    if (result.status === "upstream_error") {
      return Response.json(
        {
          success: false,
          found: false,
          reason: "network_error",
          suggestOcr: true,
          barcode: parsed.data,
          error:
            "Database is slow or unreachable right now. Retry, or snap the back label instead!",
        },
        { status: 503 }
      );
    }

    if (result.status === "not_found") {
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
      result.product.category,
      result.product.barcode,
      result.product.nutritionScoreBase
    );

    return Response.json({
      success: true,
      found: true,
      isStale: result.isStale,
      product: result.product,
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
