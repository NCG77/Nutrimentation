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

  const radius = 41;
  const strokeWidth = 9.5;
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
      className="relative inline-flex items-center justify-center shrink-0 animate-celebrate-pop"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Nutrition score ${clamped} out of 100`}
    >
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full block -rotate-90"
        aria-hidden="true"
      >
        {/* Background disc */}
        <circle cx="50" cy="50" r="46.5" fill={palette.bg} />
        {/* Track ring */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="#e4e4e7"
          strokeWidth={strokeWidth}
        />
        {/* Score progress arc */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={palette.ring}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="score-ring-arc"
        />
        {/* Outer ink border drawn in the exact same coordinate space so it never clips or shifts */}
        <circle
          cx="50"
          cy="50"
          r="48.25"
          fill="none"
          stroke="#18181b"
          strokeWidth="3.2"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span
          className="font-display font-bold tabular-nums leading-none"
          style={{ fontSize: Math.round(size * 0.3), color: palette.text }}
        >
          {displayScore}
        </span>
        <span className="mt-0.5 text-[10px] font-extrabold leading-none tracking-tight text-muted tabular-nums">
          /100
        </span>
      </div>
    </div>
  );
}
