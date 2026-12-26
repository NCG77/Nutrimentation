"use client";

import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lightbulb } from "lucide-react";

const LABEL_FACTS = [
  {
    emoji: "🍬",
    bg: "bg-[#fef2f2]",
    badge: "Hidden Sugar",
    title: "Sugar wears 10 disguises!",
    tip: "Packets may say 'maltodextrin', 'invert syrup', 'liquid glucose', or 'dextrose' instead of plain sugar. All spike blood sugar fast!",
    action: "Check total sugars AND ingredient order.",
  },
  {
    emoji: "🥄",
    bg: "bg-[#fffbeb]",
    badge: "Serving Trap",
    title: "Don’t fall for tiny servings",
    tip: "Many ₹20–₹40 packs list nutrition 'per 20g serving' even though the bag holds 80g — multiply by 4 before you eat it all!",
    action: "Always read the 'per 100g' column.",
  },
  {
    emoji: "🧂",
    bg: "bg-[#eff6ff]",
    badge: "Salt Check",
    title: "Salt ≠ Sodium on labels",
    tip: "1 gram of salt equals ~400mg of sodium. WHO recommends under 2,000mg sodium/day for adults (even less for kids!).",
    action: "Watch out for >600mg sodium per 100g.",
  },
  {
    emoji: "🏷️",
    bg: "bg-[#f5f3ff]",
    badge: "Pack Claims",
    title: "Front sells, back tells",
    tip: "'Multigrain', 'baked', or 'real fruit' can still mean 60% maida, palm oil, and tiny fruit powder. Always flip the packet over.",
    action: "Trust the ingredients list over big slogans.",
  },
  {
    emoji: "🌴",
    bg: "bg-[#ecfdf5]",
    badge: "Oil Watch",
    title: "Palm oil loves nicknames",
    tip: "If an Indian packet says 'Edible Vegetable Oil' without naming the oil, it is frequently refined palmolein oil.",
    action: "Look for named oils & lower saturated fat.",
  },
  {
    emoji: "🥇",
    bg: "bg-[#fffdf7]",
    badge: "Quick Hack",
    title: "The First-3 Ingredients Rule",
    tip: "Ingredients are listed heaviest to lightest. If sugar, maida, or palm oil is in the top 3, that’s mostly what you’re buying.",
    action: "Pick snacks led by whole grains, dal, or nuts.",
  },
  {
    emoji: "🕵️",
    bg: "bg-[#fef2f2]",
    badge: "Fine Print",
    title: "The '0g Trans Fat' loophole",
    tip: "In some rules, under 0.2g trans fat per serving can round down to '0g'. Words like 'partially hydrogenated' still mean trans fat.",
    action: "Scan ingredients for 'hydrogenated'.",
  },
];

export function LabelFactsCarousel() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const scrollToCard = (idx: number) => {
    const clamped = Math.max(0, Math.min(LABEL_FACTS.length - 1, idx));
    setActiveIndex(clamped);
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.children[clamped] as HTMLElement | undefined;
    card?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  };

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild ? (el.firstElementChild as HTMLElement).offsetWidth + 12 : 280;
    const nextIdx = Math.round(el.scrollLeft / cardWidth);
    if (nextIdx >= 0 && nextIdx < LABEL_FACTS.length && nextIdx !== activeIndex) {
      setActiveIndex(nextIdx);
    }
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Food facts and label-reading tips"
      className="space-y-3 animate-stagger-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-9 h-9 rounded-xl bg-[#fbbf24] border-2 border-ink flex items-center justify-center shrink-0">
            <Lightbulb className="w-5 h-5 text-[#18181b]" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-ink leading-tight">
              Label-Smarts Cheat Cards
            </h2>
            <p className="text-xs font-semibold text-muted">
              Swipe to learn 7 tricks food packets love to play
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => scrollToCard(activeIndex - 1)}
            disabled={activeIndex === 0}
            aria-label="Previous food fact"
            className="w-11 h-11 rounded-xl border-2 border-ink bg-white hover:bg-[#f5f2e8] disabled:opacity-40 flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollToCard(activeIndex + 1)}
            disabled={activeIndex === LABEL_FACTS.length - 1}
            aria-label="Next food fact"
            className="w-11 h-11 rounded-xl border-2 border-ink bg-white hover:bg-[#f5f2e8] disabled:opacity-40 flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth no-scrollbar"
      >
        {LABEL_FACTS.map((fact, idx) => (
          <article
            key={fact.title}
            className={`tactile-card shrink-0 w-[82%] sm:w-[290px] snap-start p-5 flex flex-col justify-between ${fact.bg}`}
            aria-label={`Fact ${idx + 1} of ${LABEL_FACTS.length}: ${fact.title}`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-3xl" aria-hidden="true">{fact.emoji}</span>
                <span className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-white border-2 border-ink text-ink">
                  {fact.badge}
                </span>
              </div>
              <h3 className="text-lg font-bold text-ink leading-snug">{fact.title}</h3>
              <p className="text-sm font-semibold text-[#3f3f46] mt-1.5 leading-relaxed">
                {fact.tip}
              </p>
            </div>
            <p className="text-xs font-extrabold text-[#047857] bg-white/80 border-2 border-ink rounded-xl px-3 py-2 mt-3">
              ✅ Tip: {fact.action}
            </p>
          </article>
        ))}
      </div>

      {/* Dot indicators */}
      <div className="flex justify-center gap-1.5" role="tablist" aria-label="Choose food fact slide">
        {LABEL_FACTS.map((fact, idx) => (
          <button
            key={fact.title}
            type="button"
            role="tab"
            aria-selected={activeIndex === idx}
            aria-label={`Slide ${idx + 1}: ${fact.title}`}
            onClick={() => scrollToCard(idx)}
            className={`h-2.5 rounded-full border border-ink transition-all cursor-pointer ${
              activeIndex === idx ? "w-7 bg-[#059669]" : "w-2.5 bg-white"
            }`}
          />
        ))}
      </div>
    </section>
  );
}
