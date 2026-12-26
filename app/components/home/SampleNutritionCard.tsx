"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { scoreProduct } from "@/app/lib/scoring";
import { ProductRecord } from "@/app/lib/types";
import { MascotBadge } from "../ui/MascotBadge";
import { ScoreDial } from "../ui/ScoreDial";
import { StoryMeters } from "../ui/StoryMeters";
import { VerdictPill } from "../ui/Guardrails";

const DEMO_SNACKS: Array<{ id: string; tabLabel: string; emoji: string; product: ProductRecord }> = [
  {
    id: "biscuit",
    tabLabel: "Cream Biscuit",
    emoji: "🍪",
    product: {
      barcode: "8901063090000",
      name: "Choco-Crunch Cream Biscuits",
      brand: "Example Pantry Pack",
      category: "Sweet Biscuits",
      imageUrl: null,
      allergensText: "wheat, milk, soy",
      ingredientsText:
        "Refined wheat flour (maida), sugar, palm oil, invert sugar syrup, liquid glucose, milk solids.",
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
    },
  },
  {
    id: "noodles",
    tabLabel: "Instant Noodles",
    emoji: "🍜",
    product: {
      barcode: "8901058850000",
      name: "Masala Instant Noodles",
      brand: "Example Kitchen Pack",
      category: "Instant Noodles",
      imageUrl: null,
      allergensText: "wheat",
      ingredientsText: "Refined wheat flour (maida), palm oil, salt, dehydrated spices, maltodextrin.",
      origin: "India",
      nutriments: {
        kcal: 410,
        fatG: 15.2,
        saturatedFatG: 7.4,
        transFatG: 0,
        carbsG: 59.0,
        sugarsG: 4.0,
        proteinG: 8.2,
        fiberG: 2.1,
        sodiumMg: 1230,
        servingSize: "1 cake (70g)",
      },
      source: "sample-fixture",
      confidence: "high",
      nutritionScoreBase: 55,
    },
  },
  {
    id: "makhana",
    tabLabel: "Roasted Makhana",
    emoji: "🥣",
    product: {
      barcode: "8909990001112",
      name: "Lightly Salted Fox Nuts",
      brand: "Example Healthy Pick",
      category: "Roasted Snacks",
      imageUrl: null,
      allergensText: "",
      ingredientsText: "Popped lotus seeds (makhana), cold-pressed olive oil, rock salt, turmeric.",
      origin: "India",
      nutriments: {
        kcal: 360,
        fatG: 7.5,
        saturatedFatG: 1.1,
        transFatG: 0,
        carbsG: 62.0,
        sugarsG: 0.5,
        proteinG: 9.8,
        fiberG: 7.2,
        sodiumMg: 180,
        servingSize: "1 bowl (25g)",
      },
      source: "sample-fixture",
      confidence: "high",
      nutritionScoreBase: 92,
    },
  },
];

export function SampleNutritionCard() {
  const [selectedId, setSelectedId] = useState("biscuit");
  const current = DEMO_SNACKS.find((s) => s.id === selectedId) || DEMO_SNACKS[0];
  const score = useMemo(
    () =>
      scoreProduct(current.product, {
        type: "kid",
        dietTypes: ["kid-safe"],
        allergens: [],
      }),
    [current.product]
  );

  return (
    <section className="tactile-card bg-white p-5 sm:p-6 space-y-4 animate-stagger-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#eff6ff] border-2 border-ink text-[11px] font-extrabold uppercase text-[#1d4ed8]">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            Live Example Card
          </span>
          <h2 className="text-xl sm:text-2xl font-bold text-ink mt-1">
            Peek inside everyday Indian snacks
          </h2>
        </div>
      </div>

      {/* Snack Switcher Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sample snacks">
        {DEMO_SNACKS.map((item) => {
          const active = item.id === selectedId;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedId(item.id)}
              className={`min-h-[44px] px-3.5 rounded-2xl border-2 text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                active
                  ? "bg-[#fbbf24] text-[#18181b] border-ink border-b-4"
                  : "bg-[#fffdf7] text-ink border-[#d4d0c5] hover:bg-[#f5f2e8]"
              }`}
            >
              <span aria-hidden="true">{item.emoji}</span>
              <span>{item.tabLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Animated Sample Verdict Panel */}
      <div
        key={current.id}
        className="rounded-2xl border-[2.5px] border-ink bg-[#fffdf7] p-4 space-y-4 animate-pop-in relative overflow-hidden"
      >
        {score.tag === "GREEN" && (
          <div className="confetti-burst" aria-hidden="true">
            <span className="confetti-dot" style={{ left: "18%", background: "#059669" }} />
            <span className="confetti-dot" style={{ left: "38%", background: "#fbbf24" }} />
            <span className="confetti-dot" style={{ left: "62%", background: "#2563eb" }} />
            <span className="confetti-dot" style={{ left: "82%", background: "#f97316" }} />
          </div>
        )}

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <MascotBadge
              mood={score.mascotMood}
              size={58}
              className={`shrink-0 ${score.tag === "GREEN" ? "animate-happy-hop" : ""}`}
              decorative
            />
            <div className="min-w-0">
              <VerdictPill tag={score.tag} label={score.verdictLabel} />
              <h3 className="text-lg sm:text-xl font-bold text-ink mt-1 leading-tight">
                {current.product.name}
              </h3>
              <p className="text-xs font-bold text-muted">{current.product.brand}</p>
            </div>
          </div>

          <ScoreDial score={score.score} tag={score.tag} size={78} />
        </div>

        <StoryMeters nutriments={current.product.nutriments} isKid />

        {score.concerns.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {score.concerns.slice(0, 3).map((c, i) => (
              <span
                key={i}
                className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#fef2f2] border border-[#dc2626] text-[#991b1b]"
              >
                {c}
              </span>
            ))}
          </div>
        )}

        <p className="text-sm font-bold text-ink">{score.simpleSummary}</p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
        <p className="text-xs font-semibold text-muted">
          Example demo data — sign up after 4 quick questions to scan real packs!
        </p>
        <Link href="/onboarding" className="btn-tactile btn-emerald text-sm !min-h-[44px] px-5 shrink-0">
          Scan Your Pantry
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
