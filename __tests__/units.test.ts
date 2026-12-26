import { describe, expect, it } from "vitest";
import {
  convertServingToPer100g,
  formatNutrient,
  normalizeNutriments,
  parseServingSizeGrams,
  scaleNutriments,
  sodiumToPercentDv,
  sugarToTeaspoons,
} from "../app/lib/units";

describe("normalizeNutriments", () => {
  it("converts Open Food Facts sodium_100g from grams to milligrams (fixes 1000x bug)", () => {
    const res = normalizeNutriments({
      sodium_100g: 0.82,
      sugars_100g: 14.2,
      "energy-kcal_100g": 410,
    });
    expect(res.sodiumMg).toBe(820);
    expect(res.sugarsG).toBe(14.2);
    expect(res.kcal).toBe(410);
  });

  it("falls back to salt_100g * 400 when sodium_100g is absent", () => {
    const res = normalizeNutriments({ salt_100g: 2.0 });
    expect(res.sodiumMg).toBe(800);
  });

  it("parses string values cleanly and rejects negatives/NaN", () => {
    const res = normalizeNutriments({
      protein_100g: "9.4g",
      fiber_100g: "abc",
      fat_100g: -5,
    });
    expect(res.proteinG).toBe(9.4);
    expect(res.fiberG).toBeNull();
    expect(res.fatG).toBeNull();
  });

  it("converts kJ to kcal when kcal is missing", () => {
    const res = normalizeNutriments({ "energy-kj_100g": 418.4 });
    expect(res.kcal).toBe(100);
  });
});

describe("playful formatters", () => {
  it("converts sugar grams to teaspoons safely", () => {
    expect(sugarToTeaspoons(20)).toBe(5);
    expect(sugarToTeaspoons(null)).toBeNull();
  });

  it("computes adult vs kid sodium % daily limit", () => {
    expect(sodiumToPercentDv(500, false)).toBe(25);
    expect(sodiumToPercentDv(750, true)).toBe(50);
  });

  it("formats nullable nutrients without crashing", () => {
    expect(formatNutrient(null, "g")).toBe("—");
    expect(formatNutrient(820, "mg", 0)).toBe("820mg");
    expect(formatNutrient(5.26, "g", 1)).toBe("5.3g");
  });
});

describe("serving-size parsing and scaling", () => {
  it("parses Indian packaged food serving strings accurately", () => {
    expect(parseServingSizeGrams("30g")).toBe(30);
    expect(parseServingSizeGrams("2 biscuits (16 g)")).toBe(16);
    expect(parseServingSizeGrams("1 sachet (12.5g)")).toBe(12.5);
    expect(parseServingSizeGrams("200 ml")).toBe(200);
    expect(parseServingSizeGrams("1 bowl")).toBeNull();
    expect(parseServingSizeGrams(null)).toBeNull();
  });

  it("scales per-100g nutriments down to a single serving", () => {
    const per100 = normalizeNutriments({
      "energy-kcal_100g": 400,
      sugars_100g: 20,
      sodium_100g: 0.6,
      protein_100g: 10,
    });
    const scaled = scaleNutriments(per100, 0.3);
    expect(scaled.kcal).toBe(120);
    expect(scaled.sugarsG).toBe(6);
    expect(scaled.sodiumMg).toBe(180);
    expect(scaled.proteinG).toBe(3);
  });

  it("converts user-entered per-serving values back to per 100g", () => {
    const perServe = normalizeNutriments({
      kcal: 120,
      sugarsG: 5,
      sodiumMg: 150,
    });
    const per100 = convertServingToPer100g(perServe, 25);
    expect(per100.kcal).toBe(480);
    expect(per100.sugarsG).toBe(20);
    expect(per100.sodiumMg).toBe(600);
  });
});
