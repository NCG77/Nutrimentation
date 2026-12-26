import { getAdminDb } from "./firebaseAdmin";
import { scoreProduct } from "./scoring";
import { normalizeNutriments } from "./units";
import { ProductRecord } from "./types";

const PRODUCT_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Honest server-side 2-tier lookup:
 *  1) Firestore cached catalog (`products/{barcode}`)
 *  2) Open Food Facts API v0 with proper User-Agent header & normalized sodium units (g -> mg)
 * Never fabricates or hallucinates missing products.
 */
export async function lookupProductByBarcode(
  barcode: string
): Promise<ProductRecord | null> {
  const db = getAdminDb();

  if (db) {
    try {
      const snap = await db.collection("products").doc(barcode).get();
      if (snap.exists) {
        const data = snap.data() as ProductRecord & { updatedAt?: string };
        const ageMs = data.updatedAt ? Date.now() - new Date(data.updatedAt).getTime() : Infinity;
        if (ageMs < PRODUCT_TTL_MS && data.nutriments) {
          return { ...data, barcode };
        }
      }
    } catch (err) {
      console.error("[lookupProductByBarcode] Firestore read error", err);
    }
  }

  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(barcode)}.json`,
      {
        headers: {
          "User-Agent": "Nutrimentation/1.0 (https://nutrimentation.in; contact@nutrimentation.in)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(8000),
        next: { revalidate: 3600 },
      }
    );

    if (!res.ok) return null;
    const json = await res.json();
    if (!json || json.status !== 1 || !json.product) {
      return null;
    }

    const p = json.product as Record<string, unknown>;
    const rawNutriments = (p.nutriments as Record<string, unknown>) || null;
    const normalized = normalizeNutriments(
      rawNutriments,
      typeof p.serving_size === "string" ? p.serving_size : null
    );

    const hasAnyNutrition =
      normalized.kcal !== null ||
      normalized.sugarsG !== null ||
      normalized.proteinG !== null ||
      normalized.fatG !== null ||
      normalized.sodiumMg !== null;

    if (!hasAnyNutrition && !p.ingredients_text) {
      return null;
    }

    const record: ProductRecord = {
      barcode,
      name:
        typeof p.product_name === "string" && p.product_name.trim()
          ? p.product_name.trim()
          : typeof p.product_name_en === "string" && p.product_name_en.trim()
            ? p.product_name_en.trim()
            : `Product ${barcode}`,
      brand:
        typeof p.brands === "string" && p.brands.trim()
          ? p.brands.trim()
          : "Unknown Brand",
      category:
        typeof p.categories === "string" && p.categories.trim()
          ? p.categories.split(",")[0].trim()
          : "Packaged Food",
      imageUrl:
        typeof p.image_front_small_url === "string"
          ? p.image_front_small_url
          : typeof p.image_front_url === "string"
            ? p.image_front_url
            : null,
      allergensText:
        typeof p.allergens === "string" && p.allergens.trim()
          ? p.allergens.replace(/[a-z]{2}:/gi, "").trim()
          : typeof p.allergens_from_ingredients === "string"
            ? p.allergens_from_ingredients.replace(/[a-z]{2}:/gi, "").trim()
            : "",
      ingredientsText:
        typeof p.ingredients_text === "string" && p.ingredients_text.trim()
          ? p.ingredients_text.trim()
          : typeof p.ingredients_text_en === "string"
            ? p.ingredients_text_en.trim()
            : "",
      origin:
        typeof p.countries === "string" && p.countries.trim()
          ? p.countries.replace(/[a-z]{2}:/gi, "").split(",")[0].trim()
          : null,
      nutriments: normalized,
      source: "open-food-facts",
      confidence: hasAnyNutrition && p.ingredients_text ? "high" : "medium",
      nutritionScoreBase: 50,
      updatedAt: new Date().toISOString(),
    };

    record.nutritionScoreBase = scoreProduct(record, null).score;

    if (db) {
      await db
        .collection("products")
        .doc(barcode)
        .set(record, { merge: true })
        .catch(() => {});
    }

    return record;
  } catch (err) {
    console.error("[lookupProductByBarcode] OFF lookup failed", err);
    return null;
  }
}

export async function fetchHigherScoringSwaps(
  category: string,
  currentBarcode: string,
  currentScore: number
): Promise<ProductRecord[]> {
  const db = getAdminDb();
  if (!db || !category) return [];
  try {
    const snap = await db
      .collection("products")
      .where("category", "==", category)
      .limit(12)
      .get();
    return snap.docs
      .map((d) => d.data() as ProductRecord)
      .filter((p) => p.barcode !== currentBarcode && p.nutritionScoreBase >= currentScore + 12)
      .sort((a, b) => b.nutritionScoreBase - a.nutritionScoreBase)
      .slice(0, 3);
  } catch {
    return [];
  }
}
