"use client";

import React, { useEffect, useState } from "react";
import { VerdictTag } from "@/app/lib/types";

interface ScoreDialProps {
  score: number;
  tag: VerdictTag;
  size?: number;
}

/**
 * Animated circular score dial with smooth count-up.
 * Immediately renders the final score when `prefers-reduced-motion: reduce` is active.
 */
export function ScoreDial({ score, tag, size = 86 }: ScoreDialProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const [displayScore, setDisplayScore] = useState(clamped);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      return;
    }

    const duration = 520;
    const start = performance.now();
    const from = 0;
    let frame = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(from + (clamped - from) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [clamped]);

  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const palette =
    tag === "GREEN"
      ? { ring: "#059669", bg: "#ecfdf5", text: "#065f46" }
      : tag === "YELLOW"
        ? { ring: "#d97706", bg: "#fffbeb", text: "#18181b" }
        : { ring: "#dc2626", bg: "#fef2f2", text: "#991b1b" };

  return (
    <div
      className="relative inline-flex items-center justify-center rounded-full border-[2.5px] border-ink shrink-0 animate-celebrate-pop"
      style={{ width: size, height: size, backgroundColor: palette.bg }}
      aria-label={`Nutrition score ${clamped} out of 100`}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e4e4e7"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.ring}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="score-ring-arc"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span
          className="font-display font-bold"
          style={{ fontSize: Math.round(size * 0.32), color: palette.text }}
        >
          {displayScore}
        </span>
        <span className="text-[10px] font-extrabold text-muted">/100</span>
      </div>
    </div>
  );
}
