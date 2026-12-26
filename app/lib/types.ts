export type DietGoalId =
  | "diabetes"
  | "pcos"
  | "heart-health"
  | "cholesterol"
  | "low-sodium"
  | "kid-safe"
  | "weight-loss"
  | "muscle-gain"
  | "vegetarian"
  | "vegan"
  | "acne-safe";

export type AllergenId =
  | "peanut"
  | "tree-nut"
  | "dairy"
  | "gluten"
  | "soy"
  | "egg"
  | "shellfish"
  | "sesame";

export type PlanId = "free" | "care_plus" | "family_shield" | "pro";

export type ByokKeyType = "text" | "vision" | "universal";

export type ProductSource =
  | "open-food-facts"
  | "label-ocr-verified"
  | "manual-entry"
  | "community-unverified"
  | "sample-fixture";

export type VerdictTag = "GREEN" | "YELLOW" | "RED";

export interface NormalizedNutriments {
  kcal: number | null;
  fatG: number | null;
  saturatedFatG: number | null;
  transFatG: number | null;
  carbsG: number | null;
  sugarsG: number | null;
  proteinG: number | null;
  fiberG: number | null;
  /** Stored strictly in MILLIGRAMS per 100g (never grams). */
  sodiumMg: number | null;
  servingSize: string | null;
}

export interface ProductRecord {
  barcode: string;
  name: string;
  brand: string;
  category: string;
  imageUrl: string | null;
  allergensText: string;
  ingredientsText: string;
  origin: string | null;
  nutriments: NormalizedNutriments;
  source: ProductSource;
  confidence: "high" | "medium" | "low";
  nutritionScoreBase: number;
  updatedAt?: string;
  /** True when the cached catalog record is older than 30 days or served as a stale fallback. */
  isStale?: boolean;
  /** Indicates whether the lookup returned a fresh record or a stale cached fallback. */
  lookupStatus?: "fresh" | "stale-fallback";
  /** Optional pack-size or variant label (e.g., "₹10 sachet", "200g family pack"). */
  packSizeNote?: string | null;
  /** Original basis entered by the user during manual/OCR entry. */
  entryBasis?: "per-100g" | "per-serving";
  /** True when this record is stored/overridden locally on the user's device. */
  localOverride?: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  avatarEmoji: string;
  type: "adult" | "kid";
  dietTypes: DietGoalId[];
  allergens: AllergenId[];
  customConcerns: string;
  readingLevel: "simple" | "detailed";
  createdAt?: string;
  updatedAt?: string;
}

export interface UserConsent {
  aiProcessing: boolean;
  consentedAt: string | null;
  policyVersion: string;
}

export interface UserUsage {
  monthKey: string;
  aiSummaries: number;
  ocrScans: number;
  extraOcrCredits: number;
  byokScans?: number;
}

export interface SessionRecord {
  id: string;
  label: string;
  createdAt: string;
  lastSeenAt: string;
  revoked: boolean;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  onboardingComplete: boolean;
  consent: UserConsent;
  activeProfileId: string;
  plan: PlanId;
  planExpiresAt: string | null;
  usage: UserUsage;
}

export interface ScoringFlag {
  code: string;
  severity: "good" | "caution" | "high" | "stop";
  title: string;
  detail: string;
}

export interface AllergenMatch {
  allergen: AllergenId;
  label: string;
  matchedTerm: string;
}

export interface ScoreResult {
  score: number;
  tag: VerdictTag;
  verdictLabel: string;
  verdictStory: string;
  mascotMood: "happy" | "thinking" | "caution" | "stop";
  allergenAlert: boolean;
  allergenMatches: AllergenMatch[];
  dietConflict: string | null;
  sugarTeaspoons: number | null;
  sodiumPercentDv: number | null;
  flags: ScoringFlag[];
  strengths: string[];
  concerns: string[];
  simpleSummary: string;
  simpleRecommendation: string;
}

export interface AISummary {
  verdict_headline: string;
  story_summary: string;
  fit_for_profile: "good" | "caution" | "avoid";
  why_it_matters: string[];
  good_points: string[];
  watch_outs: string[];
  swap_tip: string;
  confidence_note: string;
  cached?: boolean;
  usedOwnKey?: boolean;
}

export interface OnboardingDraft {
  acknowledgedDisclaimer: boolean;
  aiProcessingConsent: boolean;
  profileType: "adult" | "kid";
  profileName: string;
  avatarEmoji: string;
  dietTypes: DietGoalId[];
  allergens: AllergenId[];
  customConcerns: string;
  completedAt: string;
}

export interface ScanHistoryItem {
  id: string;
  barcode: string;
  productName: string;
  brand: string;
  imageUrl: string | null;
  score: number;
  tag: VerdictTag;
  profileId: string;
  favorite: boolean;
  allergenAlert: boolean;
  aiSummarySnapshot: AISummary | null;
  scannedAt: string;
}

export interface LabelOcrResult {
  productName: string | null;
  brand: string | null;
  ingredientsText: string | null;
  allergensText: string | null;
  nutriments: NormalizedNutriments;
  fieldConfidence: Record<string, "high" | "medium" | "low">;
  notes: string[];
}
