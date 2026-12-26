import { NormalizedNutriments } from "./types";

/**
 * Safely parse numeric nutrition values that may arrive as strings (e.g. "12.5g") or numbers.
 */
export function parseNutritionNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value === "string") {
    const cleaned = value.trim().replace(",", ".").replace(/[^0-9.\-]/g, "");
    if (!cleaned) return null;
    const parsed = Number.parseFloat(cleaned);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }
  return null;
}

/**
 * Normalizes raw Open Food Facts nutriments into safe units.
 * Critical bug fix: Open Food Facts stores `sodium_100g` in GRAMS (e.g., 0.8 = 800mg).
 * Falls back to `salt_100g * 400` mg when `sodium_100g` is missing.
 */
export function normalizeNutriments(
  raw: Record<string, unknown> | null | undefined,
  servingSizeFallback: string | null = null
): NormalizedNutriments {
  const source = raw ?? {};

  const kcalDirect = parseNutritionNumber(source["energy-kcal_100g"]);
  const kjDirect = parseNutritionNumber(source["energy-kj_100g"]);
  const kcal =
    kcalDirect !== null
      ? Math.round(kcalDirect * 10) / 10
      : kjDirect !== null
        ? Math.round((kjDirect / 4.184) * 10) / 10
        : parseNutritionNumber(source["kcal"]);

  const sodiumG = parseNutritionNumber(source["sodium_100g"]);
  const saltG = parseNutritionNumber(source["salt_100g"]);
  const sodiumMgDirect = parseNutritionNumber(source["sodiumMg"]);

  let sodiumMg: number | null = null;
  if (sodiumMgDirect !== null) {
    sodiumMg = Math.round(sodiumMgDirect);
  } else if (sodiumG !== null) {
    sodiumMg = Math.round(sodiumG * 1000);
  } else if (saltG !== null) {
    sodiumMg = Math.round(saltG * 400);
  }

  const serving =
    typeof source["serving_size"] === "string" && source["serving_size"].trim()
      ? source["serving_size"].trim()
      : typeof source["servingSize"] === "string" && source["servingSize"].trim()
        ? source["servingSize"].trim()
        : servingSizeFallback;

  const round1 = (v: number | null) =>
    v !== null ? Math.round(v * 10) / 10 : null;

  return {
    kcal,
    fatG: round1(parseNutritionNumber(source["fat_100g"] ?? source["fatG"])),
    saturatedFatG: round1(
      parseNutritionNumber(source["saturated-fat_100g"] ?? source["saturatedFatG"])
    ),
    transFatG: round1(
      parseNutritionNumber(source["trans-fat_100g"] ?? source["transFatG"])
    ),
    carbsG: round1(
      parseNutritionNumber(source["carbohydrates_100g"] ?? source["carbsG"])
    ),
    sugarsG: round1(
      parseNutritionNumber(source["sugars_100g"] ?? source["sugarsG"])
    ),
    proteinG: round1(
      parseNutritionNumber(source["protein_100g"] ?? source["proteinG"])
    ),
    fiberG: round1(
      parseNutritionNumber(source["fiber_100g"] ?? source["fiberG"])
    ),
    sodiumMg,
    servingSize: serving,
  };
}

/**
 * Formats a nullable nutrient number safely without throwing on null/strings.
 */
export function formatNutrient(
  value: number | null | undefined,
  unit: string,
  decimals = 1
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  const formatted = decimals === 0 ? Math.round(value).toString() : value.toFixed(decimals);
  return `${formatted}${unit}`;
}

/**
 * Converts grams of sugar to playful teaspoons (1 tsp ≈ 4g).
 */
export function sugarToTeaspoons(sugarsG: number | null | undefined): number | null {
  if (sugarsG === null || sugarsG === undefined || !Number.isFinite(sugarsG)) {
    return null;
  }
  return Math.round((sugarsG / 4) * 10) / 10;
}

/**
 * Computes % of WHO daily sodium guideline (2000mg adult / 1500mg kid).
 */
export function sodiumToPercentDv(
  sodiumMg: number | null | undefined,
  isKid = false
): number | null {
  if (sodiumMg === null || sodiumMg === undefined || !Number.isFinite(sodiumMg)) {
    return null;
  }
  const limit = isKid ? 1500 : 2000;
  return Math.round((sodiumMg / limit) * 100);
}

/**
 * Extracts numeric serving weight/volume in grams or ml from Indian pack labels.
 * Handles formats like "30g", "2 biscuits (16 g)", "1 sachet (12.5g)", "200 ml".
 */
export function parseServingSizeGrams(servingSize: string | null | undefined): number | null {
  if (!servingSize || typeof servingSize !== "string") return null;
  const trimmed = servingSize.trim();
  if (!trimmed) return null;

  // Prefer values inside parentheses first (e.g., "2 biscuits (16 g)")
  const parenMatch = trimmed.match(/\(\s*(\d+(?:[.,]\d+)?)\s*(?:g|gm|gms|gram|grams|ml)\s*\)/i);
  if (parenMatch) {
    const val = Number.parseFloat(parenMatch[1].replace(",", "."));
    return Number.isFinite(val) && val > 0 && val <= 2000 ? val : null;
  }

  // Otherwise match first explicit g/ml quantity
  const unitMatch = trimmed.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gm|gms|gram|grams|ml)\b/i);
  if (unitMatch) {
    const val = Number.parseFloat(unitMatch[1].replace(",", "."));
    return Number.isFinite(val) && val > 0 && val <= 2000 ? val : null;
  }

  return null;
}

/**
 * Scales per-100g nutriments by an arbitrary multiplier (e.g., servingGrams / 100).
 */
export function scaleNutriments(
  nutriments: NormalizedNutriments,
  multiplier: number
): NormalizedNutriments {
  if (!Number.isFinite(multiplier) || multiplier <= 0) {
    return { ...nutriments };
  }
  const scale1 = (v: number | null) =>
    v !== null && Number.isFinite(v) ? Math.round(v * multiplier * 10) / 10 : null;
  const scale0 = (v: number | null) =>
    v !== null && Number.isFinite(v) ? Math.round(v * multiplier) : null;

  return {
    kcal: scale1(nutriments.kcal),
    fatG: scale1(nutriments.fatG),
    saturatedFatG: scale1(nutriments.saturatedFatG),
    transFatG: scale1(nutriments.transFatG),
    carbsG: scale1(nutriments.carbsG),
    sugarsG: scale1(nutriments.sugarsG),
    proteinG: scale1(nutriments.proteinG),
    fiberG: scale1(nutriments.fiberG),
    sodiumMg: scale0(nutriments.sodiumMg),
    servingSize: nutriments.servingSize,
  };
}

/**
 * Converts nutrient values entered "per serving" into normalized "per 100g/100ml"
 * so scoring rules remain accurate across different pack sizes.
 */
export function convertServingToPer100g(
  nutriments: NormalizedNutriments,
  servingGrams: number
): NormalizedNutriments {
  if (!Number.isFinite(servingGrams) || servingGrams <= 0) {
    return { ...nutriments };
  }
  return scaleNutriments(nutriments, 100 / servingGrams);
}
