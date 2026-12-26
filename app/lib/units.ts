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
