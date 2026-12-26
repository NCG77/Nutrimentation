import { AuthError, jsonError, requireAuth } from "@/app/lib/serverAuth";
import { checkRateLimit, RateLimitError } from "@/app/lib/rateLimit";
import { consumeQuota, QuotaError, refundQuota } from "@/app/lib/serverQuota";
import {
  buildByokSlot,
  buildVisionProviderSlots,
  callVisionSlot,
  executeWithFallback,
  extractByokFromRequest,
  extractJsonObject,
} from "@/app/lib/smartEngine";
import { parseNutritionNumber } from "@/app/lib/units";
import { labelOcrRequestSchema } from "@/app/lib/validation";
import { LabelOcrResult } from "@/app/lib/types";

const LABEL_READ_PROMPT = `You extract nutrition facts and ingredients from Indian packaged food label photos.
STRICT HONESTY RULE:
- Read ONLY what is clearly printed in the image(s).
- If any number, word, or unit is blurry, cropped, or not visible, return null — NEVER guess or invent values.
- Convert per-serving values only if a per-100g column is missing, AND add a note saying so.
- Convert salt (g) to sodium (mg) using sodium_mg = salt_g * 400 if sodium is absent, and note it.
- Convert sodium (g) to sodium (mg) using * 1000.
- Return ONLY valid JSON matching:
{
  "productName": "string or null",
  "brand": "string or null",
  "servingSize": "string or null",
  "ingredientsText": "string or null",
  "allergensText": "string or null",
  "kcal": number or null,
  "fatG": number or null,
  "saturatedFatG": number or null,
  "transFatG": number or null,
  "carbsG": number or null,
  "sugarsG": number or null,
  "proteinG": number or null,
  "fiberG": number or null,
  "sodiumMg": number or null,
  "fieldConfidence": {
    "kcal": "high|medium|low",
    "sugarsG": "high|medium|low",
    "sodiumMg": "high|medium|low",
    "ingredientsText": "high|medium|low"
  },
  "notes": ["short observation if anything was unclear or converted"]
}`;

export async function POST(req: Request) {
  try {
    const user = await requireAuth(req);
    await checkRateLimit(`label:${user.uid}`, 8, 60_000);

    const body = await req.json().catch(() => null);
    const parsed = labelOcrRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid label photo payload.", 400);
    }

    const byok = extractByokFromRequest(req);
    const useByok = Boolean(byok && (byok.kind === "vision" || byok.kind === "universal"));
    const slots = useByok ? [buildByokSlot(byok!, "vision")] : buildVisionProviderSlots();

    if (slots.length === 0) {
      return jsonError("Label photo reader is temporarily unavailable. Try manual entry!", 503);
    }

    // Consume BYOK cap (100/mo free) OR standard label-photo quota atomically
    const resource = useByok ? "byok" : "ocr";
    const quota = await consumeQuota(user.uid, resource);

    let raw: Record<string, unknown>;
    try {
      const { result: rawText } = await executeWithFallback(
        slots,
        (slot) => callVisionSlot(slot, LABEL_READ_PROMPT, parsed.data.images),
        { allowRetry: !useByok }
      );
      raw = JSON.parse(extractJsonObject(rawText)) as Record<string, unknown>;
    } catch (upstreamErr) {
      await refundQuota(user.uid, resource, quota.usedCredit);
      throw upstreamErr;
    }

    const result: LabelOcrResult = {
      productName: typeof raw.productName === "string" ? raw.productName.trim().slice(0, 160) : null,
      brand: typeof raw.brand === "string" ? raw.brand.trim().slice(0, 120) : null,
      ingredientsText:
        typeof raw.ingredientsText === "string" ? raw.ingredientsText.trim().slice(0, 4000) : null,
      allergensText:
        typeof raw.allergensText === "string" ? raw.allergensText.trim().slice(0, 500) : null,
      nutriments: {
        kcal: parseNutritionNumber(raw.kcal),
        fatG: parseNutritionNumber(raw.fatG),
        saturatedFatG: parseNutritionNumber(raw.saturatedFatG),
        transFatG: parseNutritionNumber(raw.transFatG),
        carbsG: parseNutritionNumber(raw.carbsG),
        sugarsG: parseNutritionNumber(raw.sugarsG),
        proteinG: parseNutritionNumber(raw.proteinG),
        fiberG: parseNutritionNumber(raw.fiberG),
        sodiumMg:
          parseNutritionNumber(raw.sodiumMg) !== null
            ? Math.round(parseNutritionNumber(raw.sodiumMg)!)
            : null,
        servingSize: typeof raw.servingSize === "string" ? raw.servingSize.trim().slice(0, 80) : null,
      },
      fieldConfidence:
        raw.fieldConfidence && typeof raw.fieldConfidence === "object"
          ? (raw.fieldConfidence as Record<string, "high" | "medium" | "low">)
          : {},
      notes: Array.isArray(raw.notes) ? raw.notes.map(String).slice(0, 5) : [],
    };

    return Response.json({
      success: true,
      extracted: result,
      remainingLabelReads: quota.remaining,
    });
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    if (err instanceof QuotaError) {
      return jsonError(err.message, err.status, { code: "QUOTA_EXCEEDED", resource: err.resource });
    }
    if (err instanceof RateLimitError) return jsonError(err.message, err.status);
    console.error("[POST /api/scan-label]", err instanceof Error ? err.message : "unknown");
    return jsonError(
      err instanceof Error && "status" in err && (err.status === 401 || err.status === 403)
        ? err.message
        : "Could not read label photo. Try a brighter, closer shot or type details below!",
      500
    );
  }
}
