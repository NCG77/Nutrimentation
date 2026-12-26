import { DietGoalId, AllergenId } from "./types";

export const POLICY_VERSION = "2026-12-v1";

export const DIET_GOALS: Array<{
  id: DietGoalId;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
}> = [
  {
    id: "kid-safe",
    label: "Kid-Safe (Low Sugar)",
    shortLabel: "Kid-Safe",
    emoji: "🧒",
    description: "Stricter sugar, salt & artificial color checks",
  },
  {
    id: "diabetes",
    label: "Diabetes-Friendly",
    shortLabel: "Diabetes",
    emoji: "🩺",
    description: "Spots hidden sugars, high carbs & maida",
  },
  {
    id: "pcos",
    label: "PCOS Support",
    shortLabel: "PCOS",
    emoji: "🌸",
    description: "Flags refined sugar & insulin-spiking carbs",
  },
  {
    id: "heart-health",
    label: "Heart Health",
    shortLabel: "Heart",
    emoji: "❤️",
    description: "Watches saturated fat, trans fat & sodium",
  },
  {
    id: "cholesterol",
    label: "Cholesterol Care",
    shortLabel: "Cholesterol",
    emoji: "🫀",
    description: "Flags palm oil, trans fat & heavy saturated fat",
  },
  {
    id: "low-sodium",
    label: "Low Sodium / BP",
    shortLabel: "Low Salt",
    emoji: "🧂",
    description: "Alerts quickly when salt climbs above safe limits",
  },
  {
    id: "weight-loss",
    label: "Weight Balance",
    shortLabel: "Lighter",
    emoji: "⚖️",
    description: "Highlights calorie density, fiber & protein",
  },
  {
    id: "muscle-gain",
    label: "Muscle & Protein",
    shortLabel: "Protein",
    emoji: "💪",
    description: "Rewards protein-rich, lower-sugar choices",
  },
  {
    id: "vegetarian",
    label: "Vegetarian",
    shortLabel: "Veg",
    emoji: "🌱",
    description: "Checks for gelatin, rennet, meat or egg traces",
  },
  {
    id: "vegan",
    label: "Vegan",
    shortLabel: "Vegan",
    emoji: "🥬",
    description: "Flags dairy, whey, casein, honey & animal dyes",
  },
  {
    id: "acne-safe",
    label: "Skin / Acne-Safe",
    shortLabel: "Skin-Safe",
    emoji: "✨",
    description: "Watches high-GI sugar & dairy-heavy snacks",
  },
];

export const ALLERGENS: Array<{
  id: AllergenId;
  label: string;
  emoji: string;
  aliases: string[];
}> = [
  {
    id: "peanut",
    label: "Peanut",
    emoji: "🥜",
    aliases: ["peanut", "peanuts", "groundnut", "groundnuts", "mungfali", "moongfali", "arachis"],
  },
  {
    id: "tree-nut",
    label: "Tree Nut",
    emoji: "🌰",
    aliases: [
      "almond",
      "almonds",
      "cashew",
      "cashews",
      "walnut",
      "pistachio",
      "hazelnut",
      "pecan",
      "macadamia",
      "badam",
      "kaju",
      "pista",
      "akhrot",
      "tree nut",
    ],
  },
  {
    id: "dairy",
    label: "Dairy / Milk",
    emoji: "🥛",
    aliases: [
      "milk",
      "dairy",
      "whey",
      "casein",
      "caseinate",
      "lactose",
      "milk solids",
      "skimmed milk",
      "butter",
      "ghee",
      "cheese",
      "cream",
      "paneer",
      "dahi",
      "curd",
      "doodh",
    ],
  },
  {
    id: "gluten",
    label: "Gluten / Wheat",
    emoji: "🌾",
    aliases: [
      "wheat",
      "gluten",
      "maida",
      "atta",
      "refined wheat",
      "whole wheat",
      "barley",
      "rye",
      "semolina",
      "suji",
      "sooji",
      "rava",
      "spelt",
      "dalia",
    ],
  },
  {
    id: "soy",
    label: "Soy",
    emoji: "🫘",
    aliases: ["soy", "soya", "soybean", "soyabean", "soy lecithin", "tofu", "edamame", "tempeh"],
  },
  {
    id: "egg",
    label: "Egg",
    emoji: "🥚",
    aliases: ["egg", "eggs", "albumin", "albumen", "egg white", "egg yolk", "mayonnaise", "ovalbumin"],
  },
  {
    id: "shellfish",
    label: "Shellfish",
    emoji: "🦐",
    aliases: ["shrimp", "prawn", "crab", "lobster", "oyster", "mussel", "clam", "scallop", "crustacean", "shellfish"],
  },
  {
    id: "sesame",
    label: "Sesame",
    emoji: "🫙",
    aliases: ["sesame", "til", "tahini", "gingelly", "sesamum"],
  },
];

export const AVATAR_EMOJIS = ["🦁", "🐼", "🦊", "🐸", "🦄", "🐧", "🐯", "🐨", "🧑‍🍳", "👩‍🦰", "👨‍🦱", "🌟"];

export const ONBOARDING_DRAFT_KEY = "nutrimentation_onboarding_draft";
