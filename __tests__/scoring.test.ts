import { describe, expect, it } from "vitest";
import { detectAllergenMatches, scoreProduct } from "../app/lib/scoring";
import { ProductRecord } from "../app/lib/types";

const healthyWithPeanut: ProductRecord = {
  barcode: "8901234567890",
  name: "Protein Energy Bar",
  brand: "FitCo",
  category: "Snacks",
  imageUrl: null,
  allergensText: "",
  ingredientsText: "Roasted oats, mungfali (groundnut), dates, whey isolate",
  origin: "India",
  nutriments: {
    kcal: 340,
    fatG: 8,
    saturatedFatG: 1.2,
    transFatG: 0,
    carbsG: 40,
    sugarsG: 4.5,
    proteinG: 18,
    fiberG: 6,
    sodiumMg: 90,
    servingSize: "40g",
  },
  source: "open-food-facts",
  confidence: "high",
  nutritionScoreBase: 95,
};

describe("detectAllergenMatches", () => {
  it("matches Indian allergen aliases like mungfali and whey", () => {
    const matches = detectAllergenMatches(healthyWithPeanut, ["peanut", "dairy", "soy"]);
    expect(matches.map((m) => m.allergen)).toEqual(["peanut", "dairy"]);
  });
});

describe("scoreProduct", () => {
  it("NEVER skips allergen hard-stop even when nutrition score is high", () => {
    const result = scoreProduct(healthyWithPeanut, {
      allergens: ["peanut"],
      dietTypes: ["muscle-gain"],
      type: "adult",
    });
    expect(result.allergenAlert).toBe(true);
    expect(result.tag).toBe("RED");
    expect(result.mascotMood).toBe("stop");
    expect(result.flags.some((f) => f.code === "ALLERGEN_STOP")).toBe(true);
  });

  it("flags high sodium correctly in milligrams (not grams)", () => {
    const saltyNoodles: ProductRecord = {
      ...healthyWithPeanut,
      name: "Instant Masala Noodles",
      ingredientsText: "Refined wheat flour (maida), palm oil, salt",
      nutriments: {
        ...healthyWithPeanut.nutriments,
        sodiumMg: 1200,
        sugarsG: 2,
        proteinG: 6,
        fiberG: 1,
      },
    };
    const res = scoreProduct(saltyNoodles, { dietTypes: ["low-sodium"], type: "adult" });
    expect(res.flags.some((f) => f.code === "HIGH_SODIUM")).toBe(true);
    expect(res.flags.some((f) => f.code === "PALM_OIL")).toBe(true);
    expect(res.tag).not.toBe("GREEN");
  });

  it("penalizes sugar & maida more strictly for diabetes/kid-safe profiles", () => {
    const sweetPack: ProductRecord = {
      ...healthyWithPeanut,
      ingredientsText: "Maida, sugar, liquid glucose",
      nutriments: {
        ...healthyWithPeanut.nutriments,
        sugarsG: 16,
        proteinG: 4,
        fiberG: 1,
        sodiumMg: 200,
      },
    };
    const defaultRes = scoreProduct(sweetPack, { dietTypes: [], type: "adult" });
    const kidRes = scoreProduct(sweetPack, { dietTypes: ["kid-safe", "diabetes"], type: "kid" });
    expect(kidRes.score).toBeLessThan(defaultRes.score);
    expect(kidRes.flags.some((f) => f.code === "HIDDEN_SUGAR")).toBe(true);
    expect(kidRes.flags.some((f) => f.code === "REFINED_FLOUR")).toBe(true);
  });

  it("flags vegan conflicts on whey/milk", () => {
    const res = scoreProduct(healthyWithPeanut, { dietTypes: ["vegan"] });
    expect(res.dietConflict).toContain("vegan");
  });
});
