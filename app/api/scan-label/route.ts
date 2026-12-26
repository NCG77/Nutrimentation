import { GoogleGenAI } from "@google/genai";
import { AuthError, jsonError, requireAuth } from "@/app/lib/serverAuth";
import { checkRateLimit, RateLimitError } from "@/app/lib/rateLimit";
import { consumeQuota, QuotaError } from "@/app/lib/serverQuota";
import { parseNutritionNumber } from "@/app/lib/units";
import { labelOcrRequestSchema } from "@/app/lib/validation";
import { LabelOcrResult } from "@/app/lib/types";

const OCR_SYSTEM_PROMPT = `You extract nutrition facts and ingredients from Indian packaged food label photos.
STRICT HONESTY RULE:
- Read ONLY what is clearly printed in the image(s).
- If any number, word, or unit is blurry, cropped, or not visible, return null — NEVER guess or hallucinate.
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
    await checkRateLimit(`ocr:${user.uid}`, 6, 60_000);

    const body = await req.json().catch(() => null);
    const parsed = labelOcrRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message || "Invalid label photo payload.", 400);
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    if (!geminiKey) {
      return jsonError("Label OCR service is not configured on the server yet.", 503);
    }

    // Consume quota atomically before invoking Vision model.
    const quota = await consumeQuota(user.uid, "ocr");

    const ai = new GoogleGenAI({ apiKey: geminiKey });

    const imageParts = parsed.data.images.map((img) => ({
      inlineData: {
        mimeType: img.mimeType,
        data: img.base64Data,
      },
    }));

    const runExtract = async (model: string) => {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [{ text: OCR_SYSTEM_PROMPT }, ...imageParts],
          },
        ],
        config: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      });
      const text = response.text || "{}";
      return JSON.parse(text) as Record<string, unknown>;
    };

    let raw = await runExtract("gemini-2.5-flash-lite");

    // Retry once on stronger Vision model if key nutrients came back null/low-confidence
    const lowConf =
      raw.kcal === null &&
      raw.sugarsG === null &&
      raw.sodiumMg === null &&
      !raw.ingredientsText;
    if (lowConf) {
      raw = await runExtract("gemini-2.5-flash");
    }

    const result: LabelOcrResult = {
      productName: typeof raw.productName === "string" ? raw.productName.trim().slice(0, 160) : null,
      brand: typeof raw.brand === "string" ? raw.brand.trim().slice(0, 120) : null,
      ingredientsText: typeof raw.ingredientsText === "string" ? raw.ingredientsText.trim().slice(0, 4000) : null,
      allergensText: typeof raw.allergensText === "string" ? raw.allergensText.trim().slice(0, 500) : null,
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
      remainingOcrScans: quota.remaining,
    });
  } catch (err) {
    if (err instanceof AuthError) return jsonError(err.message, err.status);
    if (err instanceof QuotaError) {
      return jsonError(err.message, err.status, { code: "QUOTA_EXCEEDED", resource: err.resource });
    }
    if (err instanceof RateLimitError) return jsonError(err.message, err.status);
    console.error("[POST /api/scan-label]", err);
    return jsonError("Could not read label photo. Try a brighter, closer shot or manual entry.", 500);
  }
}
