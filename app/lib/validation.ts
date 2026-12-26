import { z } from "zod";
import { DietGoalId, AllergenId } from "./types";

const DIET_GOAL_IDS = [
  "diabetes",
  "pcos",
  "heart-health",
  "cholesterol",
  "low-sodium",
  "kid-safe",
  "weight-loss",
  "muscle-gain",
  "vegetarian",
  "vegan",
  "acne-safe",
] as const satisfies readonly DietGoalId[];

const ALLERGEN_IDS = [
  "peanut",
  "tree-nut",
  "dairy",
  "gluten",
  "soy",
  "egg",
  "shellfish",
  "sesame",
] as const satisfies readonly AllergenId[];

export const barcodeSchema = z
  .string()
  .trim()
  .regex(/^\d{8,14}$/, "Barcode must be 8 to 14 digits");

export function sanitizeFreeText(input: string, maxLen = 300): string {
  return input
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export const profileSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  name: z.string().trim().min(1, "Please enter a name").max(60),
  avatarEmoji: z.string().trim().min(1).max(16),
  type: z.enum(["adult", "kid"]),
  dietTypes: z.array(z.enum(DIET_GOAL_IDS)).max(11),
  allergens: z.array(z.enum(ALLERGEN_IDS)).max(8),
  customConcerns: z.string().max(300).transform((v) => sanitizeFreeText(v, 300)),
  readingLevel: z.enum(["simple", "detailed"]),
});

export const summarizeRequestSchema = z.object({
  barcode: barcodeSchema,
  profile: z.object({
    type: z.enum(["adult", "kid"]).default("adult"),
    dietTypes: z.array(z.enum(DIET_GOAL_IDS)).max(11).default([]),
    allergens: z.array(z.enum(ALLERGEN_IDS)).max(8).default([]),
    customConcerns: z.string().max(300).default("").transform((v) => sanitizeFreeText(v, 300)),
    readingLevel: z.enum(["simple", "detailed"]).default("simple"),
  }),
  /** Optional product payload for OCR / manual-entry products not yet stored in catalog. */
  product: z
    .object({
      barcode: barcodeSchema,
      name: z.string().trim().min(1).max(160),
      brand: z.string().trim().max(120).default("Unknown Brand"),
      category: z.string().trim().max(120).default("Packaged Snack"),
      ingredientsText: z.string().max(4000).default(""),
      allergensText: z.string().max(500).default(""),
      nutriments: z.object({
        kcal: z.number().min(0).max(2000).nullable(),
        fatG: z.number().min(0).max(100).nullable(),
        saturatedFatG: z.number().min(0).max(100).nullable(),
        transFatG: z.number().min(0).max(100).nullable(),
        carbsG: z.number().min(0).max(100).nullable(),
        sugarsG: z.number().min(0).max(100).nullable(),
        proteinG: z.number().min(0).max(100).nullable(),
        fiberG: z.number().min(0).max(100).nullable(),
        sodiumMg: z.number().min(0).max(50000).nullable(),
        servingSize: z.string().max(80).nullable(),
      }),
    })
    .optional(),
});

// ~2MB binary image ≈ 2.75M base64 chars
const MAX_BASE64_IMAGE_CHARS = 2_800_000;

export const labelOcrRequestSchema = z.object({
  barcode: z.string().trim().regex(/^\d{8,14}$/).optional(),
  images: z
    .array(
      z.object({
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        base64Data: z
          .string()
          .min(100, "Image is too small or empty")
          .max(MAX_BASE64_IMAGE_CHARS, "Image must be under 2 MB"),
      })
    )
    .min(1, "Please add at least one label photo")
    .max(2, "Maximum 2 label photos per scan"),
});

export const manualProductSubmissionSchema = z.object({
  barcode: barcodeSchema,
  name: z.string().trim().min(1).max(160),
  brand: z.string().trim().max(120).default("Unknown Brand"),
  category: z.string().trim().max(120).default("Packaged Snack"),
  ingredientsText: z.string().max(4000).default("").transform((v) => sanitizeFreeText(v, 4000)),
  allergensText: z.string().max(500).default("").transform((v) => sanitizeFreeText(v, 500)),
  shareWithCommunity: z.boolean().default(false),
  nutriments: z.object({
    kcal: z.number().min(0).max(2000).nullable(),
    fatG: z.number().min(0).max(100).nullable(),
    saturatedFatG: z.number().min(0).max(100).nullable(),
    transFatG: z.number().min(0).max(100).nullable(),
    carbsG: z.number().min(0).max(100).nullable(),
    sugarsG: z.number().min(0).max(100).nullable(),
    proteinG: z.number().min(0).max(100).nullable(),
    fiberG: z.number().min(0).max(100).nullable(),
    sodiumMg: z.number().min(0).max(50000).nullable(),
    servingSize: z.string().max(80).nullable(),
  }),
});

export const createOrderSchema = z.object({
  sku: z.enum([
    "care_plus_monthly",
    "care_plus_annual",
    "family_shield_monthly",
    "family_shield_annual",
    "ocr_pack_15",
  ]),
});
