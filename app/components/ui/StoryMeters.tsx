import React from "react";
import { NormalizedNutriments } from "@/app/lib/types";
import { formatNutrient, sodiumToPercentDv, sugarToTeaspoons } from "@/app/lib/units";

interface StoryMetersProps {
  nutriments: NormalizedNutriments;
  isKid?: boolean;
  /** Label describing the active measurement basis, e.g., "100g" or "30g serve". */
  basisLabel?: string;
}

/**
 * Playful visual storytelling meters that turn raw grams/milligrams into
 * kid-readable comparisons (sugar teaspoons & % daily salt limit).
 */
export function StoryMeters({
  nutriments,
  isKid = false,
  basisLabel = "100g",
}: StoryMetersProps) {
  const sugarTsp = sugarToTeaspoons(nutriments.sugarsG);
  const sodiumPct = sodiumToPercentDv(nutriments.sodiumMg, isKid);

  const sugarDots = sugarTsp !== null ? Math.min(8, Math.max(0, Math.round(sugarTsp))) : 0;
  const isPerServing = basisLabel !== "100g";
  const sugarHighLimit = isPerServing ? (isKid ? 6 : 10) : isKid ? 12 : 20;
  const sugarMidLimit = isPerServing ? (isKid ? 3 : 5) : isKid ? 5 : 10;
  const sodiumHighLimit = isPerServing ? (isKid ? 250 : 350) : isKid ? 450 : 600;
  const sodiumMidLimit = isPerServing ? (isKid ? 120 : 200) : isKid ? 250 : 350;

  const sugarLevel =
    nutriments.sugarsG === null
      ? "unknown"
      : nutriments.sugarsG > sugarHighLimit
        ? "high"
        : nutriments.sugarsG > sugarMidLimit
          ? "mid"
          : "low";

  const sodiumLevel =
    nutriments.sodiumMg === null
      ? "unknown"
      : nutriments.sodiumMg > sodiumHighLimit
        ? "high"
        : nutriments.sodiumMg > sodiumMidLimit
          ? "mid"
          : "low";

  const levelBg = (lvl: string) =>
    lvl === "high"
      ? "bg-[#fef2f2] border-[#dc2626]"
      : lvl === "mid"
        ? "bg-[#fffbeb] border-[#d97706]"
        : lvl === "low"
          ? "bg-[#ecfdf5] border-[#059669]"
          : "bg-[#f5f2e8] border-[#a1a1aa]";

  return (
    <div className="grid grid-cols-2 gap-3">
      {/* Sugar Spoon Story */}
      <div className={`rounded-2xl border-2 border-b-4 p-3.5 ${levelBg(sugarLevel)}`}>
        <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
          Sugar Spoons
        </p>
        <p className="font-display text-xl sm:text-2xl font-bold text-ink mt-0.5 leading-tight whitespace-nowrap">
          {sugarTsp !== null ? `~${sugarTsp} tsp` : "—"}
        </p>
        <p className="text-xs font-bold text-muted mt-0.5">
          {formatNutrient(nutriments.sugarsG, "g")} / {basisLabel}
        </p>
        {sugarTsp !== null && (
          <div className="flex flex-wrap gap-1 mt-2" aria-hidden="true">
            {Array.from({ length: sugarDots }).map((_, i) => (
              <span
                key={i}
                className="w-3.5 h-3.5 rounded-full bg-white border-2 border-ink inline-block"
              />
            ))}
            {sugarDots === 0 && (
              <span className="text-xs font-bold text-[#047857]">Barely any!</span>
            )}
          </div>
        )}
      </div>

      {/* Salt % Daily Limit Story */}
      <div className={`rounded-2xl border-2 border-b-4 p-3.5 ${levelBg(sodiumLevel)}`}>
        <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
          Salt Check
        </p>
        <p className="font-display text-xl sm:text-2xl font-bold text-ink mt-0.5 leading-tight whitespace-nowrap">
          {sodiumPct !== null ? `${sodiumPct}% DV` : "—"}
        </p>
        <p className="text-xs font-bold text-muted mt-0.5">
          {formatNutrient(nutriments.sodiumMg, "mg", 0)} sodium / {basisLabel}
        </p>
        {sodiumPct !== null && (
          <div
            className="w-full h-3 rounded-full bg-white border-2 border-ink mt-2 overflow-hidden"
            role="progressbar"
            aria-valuenow={Math.min(100, sodiumPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Sodium is ${sodiumPct} percent of daily limit`}
          >
            <div
              className="h-full"
              style={{
                width: `${Math.min(100, Math.max(4, sodiumPct))}%`,
                background:
                  sodiumLevel === "high"
                    ? "#dc2626"
                    : sodiumLevel === "mid"
                      ? "#f59e0b"
                      : "#059669",
              }}
            />
          </div>
        )}
      </div>

      {/* Protein */}
      <div className="rounded-2xl border-2 border-b-4 border-ink bg-white p-3.5">
        <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
          Power Protein
        </p>
        <p className="font-display text-2xl font-bold text-ink mt-0.5">
          {formatNutrient(nutriments.proteinG, "g")}
        </p>
        <p className="text-xs font-semibold text-muted">per {basisLabel}</p>
      </div>

      {/* Fiber */}
      <div className="rounded-2xl border-2 border-b-4 border-ink bg-white p-3.5">
        <p className="text-xs font-extrabold uppercase tracking-wide text-muted">
          Tummy Fiber
        </p>
        <p className="font-display text-2xl font-bold text-ink mt-0.5">
          {formatNutrient(nutriments.fiberG, "g")}
        </p>
        <p className="text-xs font-semibold text-muted">per {basisLabel}</p>
      </div>
    </div>
  );
}
