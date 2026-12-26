"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Heart,
  Share2,
  Sparkles,
  AlertTriangle,
  ArrowRightLeft,
} from "lucide-react";
import { AISummary, ProductRecord, ScoreResult, UserProfile } from "@/app/lib/types";
import { formatNutrient } from "@/app/lib/units";
import { getCuratedSwaps } from "@/app/lib/sampleProduct";
import { MascotBadge } from "./ui/MascotBadge";
import { AllergenStopBanner, DisclaimerBanner, VerdictPill } from "./ui/Guardrails";
import { StoryMeters } from "./ui/StoryMeters";
import { ScoreDial } from "./ui/ScoreDial";

interface ProductVerdictCardProps {
  product: ProductRecord;
  score: ScoreResult;
  profile: UserProfile | null;
  aiSummary: AISummary | null;
  aiLoading: boolean;
  aiNotice?: string | null;
  swaps?: ProductRecord[];
  favorite?: boolean;
  onToggleFavorite?: () => void;
  onRequestAi?: () => void;
  showAiButton?: boolean;
}

export function ProductVerdictCard({
  product,
  score,
  profile,
  aiSummary,
  aiLoading,
  aiNotice,
  swaps = [],
  favorite = false,
  onToggleFavorite,
  onRequestAi,
  showAiButton = false,
}: ProductVerdictCardProps) {
  const [showFullNutrition, setShowFullNutrition] = useState(false);
  const [copied, setCopied] = useState(false);

  const isKid = profile?.type === "kid" || profile?.dietTypes?.includes("kid-safe");
  const curatedSwaps = getCuratedSwaps(product.category, product.name);

  const handleShare = async () => {
    const text = `${product.name} (${product.brand}) scored ${score.score}/100 on Nutrimentation — ${score.verdictLabel}!${
      score.sugarTeaspoons !== null ? ` Sugar: ~${score.sugarTeaspoons} tsp/100g.` : ""
    } Check yours at nutrimentation.in`;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, text });
      } else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // User cancelled share
    }
  };

  return (
    <div className="space-y-4 animate-pop-in">
      {/* Un-bypassable Allergen Hard-Stop Banner */}
      <AllergenStopBanner matches={score.allergenMatches} />

      {/* Hero Verdict Card */}
      <section className="tactile-card p-5 bg-white relative overflow-hidden">
        {score.tag === "GREEN" && (
          <div className="confetti-burst" aria-hidden="true">
            <span className="confetti-dot" style={{ left: "16%", background: "#059669" }} />
            <span className="confetti-dot" style={{ left: "36%", background: "#fbbf24" }} />
            <span className="confetti-dot" style={{ left: "64%", background: "#2563eb" }} />
            <span className="confetti-dot" style={{ left: "84%", background: "#f97316" }} />
          </div>
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <MascotBadge
              mood={score.mascotMood}
              size={64}
              className={`shrink-0 ${
                score.tag === "GREEN"
                  ? "animate-happy-hop"
                  : score.mascotMood === "thinking"
                    ? "animate-wiggle-soft"
                    : ""
              }`}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <VerdictPill tag={score.tag} label={score.verdictLabel} />
                {profile && (
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-[#f5f2e8] border-2 border-[#d4d0c5] text-ink">
                    {profile.avatarEmoji} For {profile.name}
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-bold text-ink leading-tight break-words">
                {product.name}
              </h2>
              <p className="text-sm font-bold text-muted">{product.brand}</p>
            </div>
          </div>

          <ScoreDial score={score.score} tag={score.tag} size={82} />
        </div>

        <p className="mt-4 text-base font-bold text-ink bg-[#fffdf7] border-2 border-[#e4e4e7] rounded-2xl p-3.5 leading-snug">
          {score.verdictStory}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          {onToggleFavorite && (
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-pressed={favorite}
              className={`btn-tactile text-sm !min-h-[44px] ${
                favorite ? "btn-mango" : "btn-white"
              }`}
            >
              <Heart
                className="w-4 h-4"
                fill={favorite ? "#18181b" : "none"}
                aria-hidden="true"
              />
              {favorite ? "Saved" : "Save"}
            </button>
          )}
          <button
            type="button"
            onClick={handleShare}
            className="btn-tactile btn-white text-sm !min-h-[44px]"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
            {copied ? "Copied!" : "Share Card"}
          </button>
        </div>
      </section>

      {/* Playful Sugar Spoon & Salt Check Meters */}
      <StoryMeters nutriments={product.nutriments} isKid={Boolean(isKid)} />

      {/* Smart NutriBuddy Story Card (with instant rule-based fallback) */}
      <section className="tactile-card p-5 bg-[#f5f3ff]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#7c3aed]" aria-hidden="true" />
            <h3 className="text-lg font-bold text-ink">
              {aiSummary ? aiSummary.verdict_headline : "NutriBuddy Quick Story"}
            </h3>
          </div>
          <span className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border-2 border-ink bg-white text-ink">
            {aiSummary
              ? aiSummary.usedOwnKey
                ? "Own-Key Story"
                : aiSummary.cached
                  ? "Saved Story"
                  : "Smart Story"
              : "Instant Rule Check"}
          </span>
        </div>

        {aiLoading ? (
          <div className="space-y-2 py-2" role="status" aria-label="Writing your snack story">
            <div className="h-4 rounded-lg shimmer-bar w-5/6" />
            <div className="h-4 rounded-lg shimmer-bar w-2/3" />
          </div>
        ) : aiSummary ? (
          <div className="space-y-3 text-sm font-semibold text-ink animate-pop-in">
            <p className="leading-relaxed">{aiSummary.story_summary}</p>
            {aiSummary.why_it_matters.length > 0 && (
              <div className="rounded-xl bg-white border-2 border-ink p-3">
                <p className="text-xs font-extrabold uppercase text-[#7c3aed] mb-1">
                  Why it matters for you
                </p>
                <ul className="space-y-1 list-disc list-inside">
                  {aiSummary.why_it_matters.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="rounded-xl bg-[#ecfdf5] border-2 border-[#059669] p-3 text-[#064e3b] font-bold">
              💡 Swap tip: {aiSummary.swap_tip}
            </p>
            <p className="text-xs text-muted">{aiSummary.confidence_note}</p>
          </div>
        ) : (
          <div className="space-y-3 text-sm font-semibold text-ink">
            <p>{score.simpleSummary}</p>
            <p className="font-bold text-[#047857]">{score.simpleRecommendation}</p>
            {aiNotice && (
              <p className="text-xs font-bold text-[#92400e] bg-[#fffbeb] border-2 border-[#d97706] rounded-xl p-2.5">
                {aiNotice}
              </p>
            )}
            {showAiButton && onRequestAi && (
              <button
                type="button"
                onClick={onRequestAi}
                className="btn-tactile btn-sky text-sm w-full sm:w-auto"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                Get NutriBuddy Story
              </button>
            )}
          </div>
        )}
      </section>

      {/* Good Points & Watch Outs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="tactile-card p-4 bg-[#ecfdf5]">
          <h3 className="text-base font-bold text-[#065f46] flex items-center gap-1.5 mb-2">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            Good Stuff
          </h3>
          {(aiSummary?.good_points?.length || score.strengths.length) > 0 ? (
            <ul className="space-y-1.5 text-sm font-bold text-[#064e3b]">
              {(aiSummary?.good_points?.length ? aiSummary.good_points : score.strengths).map(
                (s, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span aria-hidden="true">•</span>
                    <span>{s}</span>
                  </li>
                )
              )}
            </ul>
          ) : (
            <p className="text-sm font-semibold text-[#065f46]">
              Limited standout positives on this label.
            </p>
          )}
        </div>

        <div className="tactile-card p-4 bg-[#fffbeb]">
          <h3 className="text-base font-bold text-[#92400e] flex items-center gap-1.5 mb-2">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            Watch Out For
          </h3>
          {(aiSummary?.watch_outs?.length || score.concerns.length) > 0 ? (
            <ul className="space-y-1.5 text-sm font-bold text-[#78350f]">
              {(aiSummary?.watch_outs?.length ? aiSummary.watch_outs : score.concerns).map(
                (c, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span aria-hidden="true">•</span>
                    <span>{c}</span>
                  </li>
                )
              )}
            </ul>
          ) : (
            <p className="text-sm font-semibold text-[#78350f]">
              No major red flags found for your profile!
            </p>
          )}
        </div>
      </section>

      {/* Healthier Indian Swaps */}
      <section className="tactile-card p-5 bg-white">
        <h3 className="text-lg font-bold text-ink flex items-center gap-2 mb-3">
          <ArrowRightLeft className="w-5 h-5 text-[#047857]" aria-hidden="true" />
          Healthier Indian Swaps
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {swaps.length > 0
            ? swaps.map((swap) => (
                <div key={swap.barcode} className="tactile-card-soft p-3.5">
                  <p className="font-display font-bold text-ink">{swap.name}</p>
                  <p className="text-xs font-bold text-muted">{swap.brand}</p>
                  <span className="inline-block mt-1.5 text-xs font-extrabold px-2 py-0.5 rounded-full bg-[#059669] text-white border border-ink">
                    Score {swap.nutritionScoreBase}/100
                  </span>
                </div>
              ))
            : curatedSwaps.map((s, idx) => (
                <div key={idx} className="tactile-card-soft p-3.5">
                  <p className="font-display font-bold text-ink">{s.title}</p>
                  <p className="text-xs font-extrabold text-[#047857] mt-0.5">{s.brandHint}</p>
                  <p className="text-xs font-semibold text-muted mt-1">{s.whyBetter}</p>
                </div>
              ))}
        </div>
      </section>

      {/* Expandable Complete Nutrition & Ingredients */}
      <section className="tactile-card bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setShowFullNutrition((v) => !v)}
          aria-expanded={showFullNutrition}
          className="w-full px-5 py-4 flex items-center justify-between gap-2 font-display font-bold text-lg text-ink cursor-pointer hover:bg-[#f5f2e8]"
        >
          <span>Full Nutrition Label & Ingredients</span>
          {showFullNutrition ? (
            <ChevronUp className="w-5 h-5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-5 h-5" aria-hidden="true" />
          )}
        </button>

        {showFullNutrition && (
          <div className="px-5 pb-5 space-y-4 border-t-2 border-[#e4e4e7] pt-4 animate-pop-in">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="visually-hidden">Nutrition values per 100 grams</caption>
                <thead>
                  <tr className="border-b-2 border-ink text-left">
                    <th scope="col" className="py-2 font-extrabold">Nutrient</th>
                    <th scope="col" className="py-2 font-extrabold text-right">Per 100g</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e4e7] font-semibold">
                  <tr><td className="py-2">Energy</td><td className="py-2 text-right">{formatNutrient(product.nutriments.kcal, " kcal", 0)}</td></tr>
                  <tr><td className="py-2">Total Fat</td><td className="py-2 text-right">{formatNutrient(product.nutriments.fatG, "g")}</td></tr>
                  <tr><td className="py-2">Saturated Fat</td><td className="py-2 text-right">{formatNutrient(product.nutriments.saturatedFatG, "g")}</td></tr>
                  <tr><td className="py-2">Trans Fat</td><td className="py-2 text-right">{formatNutrient(product.nutriments.transFatG, "g")}</td></tr>
                  <tr><td className="py-2">Carbohydrates</td><td className="py-2 text-right">{formatNutrient(product.nutriments.carbsG, "g")}</td></tr>
                  <tr><td className="py-2">Sugars</td><td className="py-2 text-right">{formatNutrient(product.nutriments.sugarsG, "g")}</td></tr>
                  <tr><td className="py-2">Protein</td><td className="py-2 text-right">{formatNutrient(product.nutriments.proteinG, "g")}</td></tr>
                  <tr><td className="py-2">Fiber</td><td className="py-2 text-right">{formatNutrient(product.nutriments.fiberG, "g")}</td></tr>
                  <tr><td className="py-2">Sodium</td><td className="py-2 text-right">{formatNutrient(product.nutriments.sodiumMg, "mg", 0)}</td></tr>
                </tbody>
              </table>
            </div>

            {product.ingredientsText && (
              <div>
                <h4 className="font-display font-bold text-ink text-sm mb-1">Ingredients</h4>
                <p className="text-xs font-semibold text-muted leading-relaxed bg-[#f5f2e8] p-3 rounded-xl border border-[#d4d0c5]">
                  {product.ingredientsText}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-muted">
              <span>Barcode: {product.barcode}</span>
              <span className="px-2.5 py-1 rounded-full bg-[#f5f2e8] border border-[#d4d0c5]">
                Source: {product.source}
              </span>
            </div>
          </div>
        )}
      </section>

      <DisclaimerBanner compact />
    </div>
  );
}
