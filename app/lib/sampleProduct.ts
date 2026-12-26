import { ProductRecord } from "./types";

/**
 * Static educational sample fixture shown on Onboarding Step 4 so new users
 * experience the NutriBuddy verdict story before creating an account (zero API cost).
 */
export const SAMPLE_SNACK: ProductRecord = {
  barcode: "8901063090000",
  name: "Choco-Crunch Cream Biscuits (Sample)",
  brand: "Demo Pantry Co.",
  category: "Sweet Biscuits",
  imageUrl: null,
  allergensText: "Contains wheat (gluten), milk solids, soy lecithin",
  ingredientsText:
    "Refined wheat flour (maida), sugar, palm oil, invert sugar syrup, cocoa solids, milk solids, liquid glucose, raising agents, soy lecithin, artificial flavours.",
  origin: "India",
  nutriments: {
    kcal: 486,
    fatG: 20.5,
    saturatedFatG: 10.2,
    transFatG: 0.1,
    carbsG: 69.0,
    sugarsG: 28.4,
    proteinG: 5.2,
    fiberG: 1.8,
    sodiumMg: 340,
    servingSize: "3 biscuits (30g)",
  },
  source: "sample-fixture",
  confidence: "high",
  nutritionScoreBase: 32,
};

/**
 * Curated fallback Indian swap suggestions by broad category keyword
 * when Firestore doesn't yet have enough higher-scoring products in the same category.
 */
export interface SwapSuggestion {
  title: string;
  brandHint: string;
  whyBetter: string;
  searchQuery: string;
  isPartnerLink?: boolean;
}

export function getCuratedSwaps(category: string, productName: string): SwapSuggestion[] {
  const text = `${category} ${productName}`.toLowerCase();
  if (text.includes("biscuit") || text.includes("cookie") || text.includes("wafer")) {
    return [
      {
        title: "Roasted Makhana (Fox Nuts)",
        brandHint: "Plain salted or pudina",
        whyBetter: "Lower sugar, baked crunch, zero palm oil.",
        searchQuery: "roasted makhana fox nuts",
      },
      {
        title: "Ragi or Millet Unsweetened Crackers",
        brandHint: "Look for whole grain #1 ingredient",
        whyBetter: "Higher fiber and steady energy release.",
        searchQuery: "ragi millet crackers no sugar",
      },
    ];
  }
  if (text.includes("noodle") || text.includes("pasta") || text.includes("ramen")) {
    return [
      {
        title: "Millet / Whole Wheat Noodles",
        brandHint: "Non-fried, low-sodium masala",
        whyBetter: "Less maida and much lower salt per serving.",
        searchQuery: "millet noodles non fried low sodium",
      },
      {
        title: "Roasted Oats Masala Khichdi",
        brandHint: "Single-serve home-style pouch",
        whyBetter: "Higher fiber & protein with simpler spices.",
        searchQuery: "oats khichdi low sodium",
      },
    ];
  }
  if (text.includes("drink") || text.includes("juice") || text.includes("malt") || text.includes("soda")) {
    return [
      {
        title: "Unsweetened Tender Coconut Water",
        brandHint: "Check 'No added sugar' on pack",
        whyBetter: "Natural electrolytes without syrup spikes.",
        searchQuery: "unsweetened coconut water",
      },
      {
        title: "Spiced Buttermilk (Chaas)",
        brandHint: "Plain curd + jeera + pinch of salt",
        whyBetter: "Probiotic goodness with minimal sugar.",
        searchQuery: "plain chaas buttermilk",
      },
    ];
  }
  return [
    {
      title: "Unsalted Roasted Peanuts or Chana",
      brandHint: "Classic Indian protein crunch",
      whyBetter: "High protein & fiber keeps kids and adults full longer.",
      searchQuery: "roasted chana unsalted",
    },
    {
      title: "Fresh Fruit + Plain Curd Bowl",
      brandHint: "Seasonal fruit with no added syrup",
      whyBetter: "Whole-food vitamins without ultra-processed oils.",
      searchQuery: "plain dahi curd",
    },
  ];
}
