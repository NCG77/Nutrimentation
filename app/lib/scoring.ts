import { ALLERGENS } from "./constants";
import { sodiumToPercentDv, sugarToTeaspoons } from "./units";
import {
  AllergenId,
  AllergenMatch,
  DietGoalId,
  ProductRecord,
  ScoreResult,
  ScoringFlag,
  UserProfile,
  VerdictTag,
} from "./types";

const HIDDEN_SUGAR_ALIASES = [
  "high fructose corn syrup",
  "invert sugar",
  "invert syrup",
  "liquid glucose",
  "maltodextrin",
  "glucose syrup",
  "corn syrup",
  "dextrose",
  "fructose",
];

const PALM_AND_TRANS_TERMS = [
  "palm oil",
  "palmolein",
  "palm fat",
  "partially hydrogenated",
  "hydrogenated vegetable oil",
  "interesterified",
  "vanaspati",
];

const ADDITIVE_FLAGS: Array<{ term: string; label: string; penalty: number; detail: string }> = [
  {
    term: "artificial color",
    label: "Artificial colors",
    penalty: 8,
    detail: "Synthetic dyes are best limited, especially for kids.",
  },
  {
    term: "artificial colour",
    label: "Artificial colors",
    penalty: 8,
    detail: "Synthetic dyes are best limited, especially for kids.",
  },
  {
    term: "tartrazine",
    label: "Tartrazine (E102)",
    penalty: 10,
    detail: "Synthetic yellow dye often avoided in kid-safe snacks.",
  },
  {
    term: "sunset yellow",
    label: "Sunset Yellow (E110)",
    penalty: 10,
    detail: "Synthetic food color best kept as an occasional treat.",
  },
  {
    term: "sodium nitrite",
    label: "Sodium nitrite",
    penalty: 12,
    detail: "Preservative commonly used in processed meats.",
  },
  {
    term: "butylated hydroxyanisole",
    label: "BHA preservative",
    penalty: 10,
    detail: "Synthetic antioxidant preservative worth limiting.",
  },
  {
    term: "butylated hydroxytoluene",
    label: "BHT preservative",
    penalty: 10,
    detail: "Synthetic antioxidant preservative worth limiting.",
  },
  {
    term: "propylene glycol",
    label: "Propylene glycol",
    penalty: 8,
    detail: "Ultra-processed additive.",
  },
];

const NON_VEG_TERMS = [
  "gelatin",
  "gelatine",
  "carmine",
  "cochineal",
  "e120",
  "ins 120",
  "chicken",
  "beef",
  "pork",
  "fish",
  "shrimp",
  "prawn",
  "meat",
  "anchovy",
  "lard",
  "rennet",
];

const NON_VEGAN_TERMS = [
  ...NON_VEG_TERMS,
  "milk",
  "whey",
  "casein",
  "lactose",
  "butter",
  "ghee",
  "cheese",
  "cream",
  "honey",
  "egg",
  "albumin",
];

const REFINED_FLOUR_TERMS = ["maida", "refined wheat flour", "refined flour", "enriched flour"];

function matchesWordOrPhrase(haystack: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(^|[^a-z])${escaped}([^a-z]|$)`, "i");
  return regex.test(haystack);
}

/**
 * Un-bypassable allergen detector supporting common Indian ingredient aliases
 * (e.g., mungfali -> peanut, badam -> tree-nut, maida -> gluten, whey/casein -> dairy).
 */
export function detectAllergenMatches(
  product: Pick<ProductRecord, "ingredientsText" | "allergensText" | "name">,
  userAllergens: AllergenId[]
): AllergenMatch[] {
  if (!userAllergens || userAllergens.length === 0) return [];
  const combinedText = `${product.allergensText || ""} ${product.ingredientsText || ""} ${product.name || ""}`.toLowerCase();
  const matches: AllergenMatch[] = [];

  for (const allergenId of userAllergens) {
    const def = ALLERGENS.find((a) => a.id === allergenId);
    if (!def) continue;
    const hit = def.aliases.find((alias) => matchesWordOrPhrase(combinedText, alias));
    if (hit) {
      matches.push({ allergen: allergenId, label: def.label, matchedTerm: hit });
    }
  }
  return matches;
}

/**
 * Deterministic nutrition & personalization scoring engine (₹0 cost, instant, auditable).
 * Never skips allergen/diet checks even when a product has a high base score.
 */
export function scoreProduct(
  product: ProductRecord,
  profile?: Partial<UserProfile> | null
): ScoreResult {
  const nutriments = product.nutriments;
  const ingredientsLower = (product.ingredientsText || "").toLowerCase();
  const dietTypes = new Set<DietGoalId>(profile?.dietTypes ?? []);
  const isKid = profile?.type === "kid" || dietTypes.has("kid-safe");
  const userAllergens = profile?.allergens ?? [];

  let score = 100;
  const flags: ScoringFlag[] = [];
  const strengths: string[] = [];
  const concerns: string[] = [];

  // 1. Allergen hard-stop (checked FIRST, NEVER skipped)
  const allergenMatches = detectAllergenMatches(product, userAllergens);
  const allergenAlert = allergenMatches.length > 0;
  if (allergenAlert) {
    const names = allergenMatches.map((m) => `${m.label} (${m.matchedTerm})`).join(", ");
    flags.push({
      code: "ALLERGEN_STOP",
      severity: "stop",
      title: `STOP — Possible Allergen: ${allergenMatches.map((m) => m.label).join(", ")}`,
      detail: `Matched on label text: ${names}. Always double-check the physical packet.`,
    });
    concerns.push(`Contains or may contain ${names}`);
  }

  // 2. Veg / Vegan conflict checks
  let dietConflict: string | null = null;
  if (dietTypes.has("vegetarian")) {
    const hit = NON_VEG_TERMS.find((t) => matchesWordOrPhrase(ingredientsLower, t));
    if (hit) {
      dietConflict = `May not be vegetarian (mentions "${hit}")`;
    }
  }
  if (!dietConflict && dietTypes.has("vegan")) {
    const hit = NON_VEGAN_TERMS.find((t) => matchesWordOrPhrase(ingredientsLower, t));
    if (hit) {
      dietConflict = `May not be vegan (mentions "${hit}")`;
    }
  }
  if (dietConflict) {
    score -= 20;
    flags.push({
      code: "DIET_CONFLICT",
      severity: "high",
      title: "Dietary Preference Alert",
      detail: dietConflict,
    });
    concerns.push(dietConflict);
  }

  // 3. Sugar evaluation (stricter for kids / diabetes / PCOS / acne)
  const sugar = nutriments.sugarsG;
  const sugarTsp = sugarToTeaspoons(sugar);
  const strictSugar = isKid || dietTypes.has("diabetes") || dietTypes.has("pcos") || dietTypes.has("acne-safe");
  if (sugar !== null) {
    if (sugar > (strictSugar ? 12 : 20)) {
      score -= strictSugar ? 30 : 24;
      const msg = `${sugar.toFixed(1)}g sugar (${sugarTsp} tsp) per 100g`;
      flags.push({
        code: "HIGH_SUGAR",
        severity: "high",
        title: "Whoa! High Sugar",
        detail: `${msg} — heavy sugar spike for your goals.`,
      });
      concerns.push(`High sugar: ${msg}`);
    } else if (sugar > (strictSugar ? 5 : 10)) {
      score -= strictSugar ? 14 : 10;
      const msg = `${sugar.toFixed(1)}g sugar (${sugarTsp} tsp) per 100g`;
      flags.push({
        code: "MOD_SUGAR",
        severity: "caution",
        title: "Moderate Sugar",
        detail: `${msg} — watch portion size.`,
      });
      concerns.push(`Moderate sugar: ${msg}`);
    } else if (sugar <= 5) {
      score += 4;
      strengths.push(`Low sugar (${sugar.toFixed(1)}g per 100g)`);
    }
  }

  // Hidden sugar aliases
  const hiddenSugarHits = HIDDEN_SUGAR_ALIASES.filter((t) => ingredientsLower.includes(t));
  if (hiddenSugarHits.length > 0) {
    score -= strictSugar ? 10 : 6;
    flags.push({
      code: "HIDDEN_SUGAR",
      severity: "caution",
      title: "Hidden Sugar Alert",
      detail: `Contains ${hiddenSugarHits.slice(0, 2).join(", ")} (fast-digesting sugar).`,
    });
    concerns.push(`Hidden sugar: ${hiddenSugarHits[0]}`);
  }

  // 4. Sodium evaluation (STRICTLY in MILLIGRAMS — fixes 1000x bug!)
  const sodiumMg = nutriments.sodiumMg;
  const sodiumPct = sodiumToPercentDv(sodiumMg, isKid);
  const strictSodium = isKid || dietTypes.has("low-sodium") || dietTypes.has("heart-health");
  if (sodiumMg !== null) {
    if (sodiumMg > (strictSodium ? 450 : 600)) {
      score -= strictSodium ? 26 : 20;
      flags.push({
        code: "HIGH_SODIUM",
        severity: "high",
        title: "Very Salty",
        detail: `${sodiumMg}mg sodium (${sodiumPct}% of daily limit) per 100g.`,
      });
      concerns.push(`High sodium: ${sodiumMg}mg (${sodiumPct}% DV)`);
    } else if (sodiumMg > (strictSodium ? 250 : 350)) {
      score -= strictSodium ? 12 : 8;
      flags.push({
        code: "MOD_SODIUM",
        severity: "caution",
        title: "Moderate Salt",
        detail: `${sodiumMg}mg sodium (${sodiumPct}% of daily limit) per 100g.`,
      });
      concerns.push(`Moderate sodium: ${sodiumMg}mg`);
    } else if (sodiumMg <= 120) {
      strengths.push(`Low sodium (${sodiumMg}mg per 100g)`);
    }
  }

  // 5. Saturated fat, trans fat & palm oil
  const satFat = nutriments.saturatedFatG;
  const strictFat = dietTypes.has("heart-health") || dietTypes.has("cholesterol");
  if (satFat !== null) {
    if (satFat > (strictFat ? 6 : 10)) {
      score -= strictFat ? 22 : 16;
      flags.push({
        code: "HIGH_SAT_FAT",
        severity: "high",
        title: "High Saturated Fat",
        detail: `${satFat.toFixed(1)}g saturated fat per 100g.`,
      });
      concerns.push(`High saturated fat (${satFat.toFixed(1)}g)`);
    } else if (satFat > (strictFat ? 3.5 : 5)) {
      score -= 8;
      concerns.push(`Moderate saturated fat (${satFat.toFixed(1)}g)`);
    }
  }

  if (nutriments.transFatG !== null && nutriments.transFatG > 0.2) {
    score -= 18;
    flags.push({
      code: "TRANS_FAT",
      severity: "high",
      title: "Trans Fat Detected",
      detail: `${nutriments.transFatG.toFixed(1)}g trans fat per 100g — best avoided.`,
    });
    concerns.push(`Contains trans fat (${nutriments.transFatG.toFixed(1)}g)`);
  }

  const palmHit = PALM_AND_TRANS_TERMS.find((t) => ingredientsLower.includes(t));
  if (palmHit) {
    score -= strictFat ? 12 : 7;
    flags.push({
      code: "PALM_OIL",
      severity: "caution",
      title: "Uses Palm / Hydrogenated Fat",
      detail: `Label mentions "${palmHit}".`,
    });
    concerns.push(`Contains ${palmHit}`);
  }

  // 6. Refined flour (maida) check for Diabetes / PCOS / Weight balance
  if (dietTypes.has("diabetes") || dietTypes.has("pcos") || dietTypes.has("weight-loss")) {
    const maidaHit = REFINED_FLOUR_TERMS.find((t) => ingredientsLower.includes(t));
    if (maidaHit) {
      score -= 10;
      flags.push({
        code: "REFINED_FLOUR",
        severity: "caution",
        title: "Refined Flour (Maida)",
        detail: `Contains "${maidaHit}" — digests quickly compared to whole grains.`,
      });
      concerns.push(`Refined flour (${maidaHit})`);
    }
  }

  // 7. Calorie density
  if (nutriments.kcal !== null && nutriments.kcal > 420) {
    score -= dietTypes.has("weight-loss") ? 12 : 6;
    concerns.push(`Calorie-dense (${Math.round(nutriments.kcal)} kcal/100g)`);
  }

  // 8. Additives / synthetic colors
  for (const add of ADDITIVE_FLAGS) {
    if (ingredientsLower.includes(add.term)) {
      score -= isKid ? add.penalty + 3 : add.penalty;
      flags.push({
        code: `ADD_${add.label.toUpperCase().replace(/[^A-Z]/g, "_")}`,
        severity: "caution",
        title: add.label,
        detail: add.detail,
      });
      concerns.push(add.label);
    }
  }

  // 9. Positive bonuses (Protein & Fiber)
  if (nutriments.proteinG !== null && nutriments.proteinG >= 8) {
    score += dietTypes.has("muscle-gain") ? 10 : 6;
    strengths.push(`Good protein (${nutriments.proteinG.toFixed(1)}g per 100g)`);
    flags.push({
      code: "GOOD_PROTEIN",
      severity: "good",
      title: "Strong Protein",
      detail: `${nutriments.proteinG.toFixed(1)}g protein per 100g helps keep you full.`,
    });
  }
  if (nutriments.fiberG !== null && nutriments.fiberG >= 4) {
    score += 7;
    strengths.push(`Rich in fiber (${nutriments.fiberG.toFixed(1)}g per 100g)`);
    flags.push({
      code: "GOOD_FIBER",
      severity: "good",
      title: "Fiber Boost",
      detail: `${nutriments.fiberG.toFixed(1)}g fiber per 100g supports steady energy.`,
    });
  }

  // Clamp 0..100
  const finalScore = Math.max(0, Math.min(100, Math.round(score)));

  let tag: VerdictTag = "GREEN";
  let verdictLabel = "Awesome Pick!";
  let mascotMood: ScoreResult["mascotMood"] = "happy";
  let verdictStory = "Nice everyday choice — low on the sneaky stuff and fits your profile well.";

  if (allergenAlert) {
    tag = "RED";
    verdictLabel = "STOP — Allergen Check!";
    mascotMood = "stop";
    verdictStory = `Hold on! This packet lists ingredients tied to your saved allergy (${allergenMatches
      .map((m) => m.label)
      .join(", ")}). Double-check the real pack before eating.`;
  } else if (finalScore < 45) {
    tag = "RED";
    verdictLabel = "Save for Treats";
    mascotMood = "caution";
    verdictStory =
      sugarTsp !== null && sugarTsp >= 4
        ? `This packs about ${sugarTsp} teaspoons of sugar per 100g. Better as an occasional treat than an everyday snack.`
        : "Heavy on salt, saturated fat, or additives for your goals. Let's look for a brighter swap!";
  } else if (finalScore < 72) {
    tag = "YELLOW";
    verdictLabel = "Enjoy Sometimes";
    mascotMood = "thinking";
    verdictStory =
      "A mixed bag — decent in spots, with a few things to watch. Pair it with whole foods or keep portions small.";
  }

  const simpleSummary = allergenAlert
    ? verdictStory
    : strengths.length > 0 && concerns.length > 0
      ? `Good side: ${strengths[0]}. Watch out for: ${concerns[0]}.`
      : concerns.length > 0
        ? `Main watch-out: ${concerns.slice(0, 2).join(" and ")}.`
        : strengths.length > 0
          ? `Nice balance! ${strengths.slice(0, 2).join(" and ")}.`
          : "Balanced label with limited nutrition warnings.";

  const simpleRecommendation = allergenAlert
    ? "Skip unless verified safe on the physical package."
    : tag === "GREEN"
      ? "Great to keep in the regular snack rotation."
      : tag === "YELLOW"
        ? "Okay occasionally — check serving size first."
        : "Best as a rare treat; check healthier Indian swaps.";

  return {
    score: finalScore,
    tag,
    verdictLabel,
    verdictStory,
    mascotMood,
    allergenAlert,
    allergenMatches,
    dietConflict,
    sugarTeaspoons: sugarTsp,
    sodiumPercentDv: sodiumPct,
    flags,
    strengths: strengths.slice(0, 4),
    concerns: concerns.slice(0, 4),
    simpleSummary,
    simpleRecommendation,
  };
}
