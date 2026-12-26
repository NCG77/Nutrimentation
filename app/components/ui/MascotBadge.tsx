import React from "react";

export type MascotMood = "happy" | "thinking" | "caution" | "stop" | "detective";

interface MascotBadgeProps {
  mood?: MascotMood;
  size?: number;
  className?: string;
  decorative?: boolean;
}

const MOOD_META: Record<
  MascotMood,
  { body: string; cheek: string; hat: string; label: string }
> = {
  happy: { body: "#10B981", cheek: "#FDE68A", hat: "#047857", label: "NutriBuddy cheering happily" },
  thinking: { body: "#FBBF24", cheek: "#FED7AA", hat: "#B45309", label: "NutriBuddy thinking carefully" },
  caution: { body: "#F97316", cheek: "#FECACA", hat: "#9A3412", label: "NutriBuddy showing caution" },
  stop: { body: "#DC2626", cheek: "#FEE2E2", hat: "#7F1D1D", label: "NutriBuddy holding up a stop warning" },
  detective: { body: "#059669", cheek: "#FDE68A", hat: "#2563EB", label: "NutriBuddy food detective" },
};

/**
 * Lightweight inline SVG mascot — zero network image downloads, high contrast,
 * crisp thick ink outlines matching the tactile kid-friendly UI system.
 */
export function MascotBadge({
  mood = "detective",
  size = 76,
  className = "",
  decorative = false,
}: MascotBadgeProps) {
  const m = MOOD_META[mood];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : m.label}
      aria-hidden={decorative ? true : undefined}
    >
      {/* Leaf sprout / detective crest */}
      <path
        d="M50 22 C46 10, 32 8, 30 18 C38 24, 46 24, 50 22 Z"
        fill="#34D399"
        stroke="#18181B"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="M50 22 C56 8, 72 8, 72 19 C64 24, 55 24, 50 22 Z"
        fill={m.hat}
        stroke="#18181B"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Rounded snack-shield body */}
      <rect
        x="16"
        y="24"
        width="68"
        height="64"
        rx="28"
        fill={m.body}
        stroke="#18181B"
        strokeWidth="4"
      />
      {/* Subtle belly highlight */}
      <ellipse cx="50" cy="64" rx="22" ry="15" fill="#FFFFFF" fillOpacity="0.22" />
      {/* Eyes */}
      {mood === "stop" ? (
        <>
          <path d="M32 48 L42 54 M42 48 L32 54" stroke="#18181B" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M58 48 L68 54 M68 48 L58 54" stroke="#18181B" strokeWidth="4.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="37" cy="50" r="6.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="3" />
          <circle cx="63" cy="50" r="6.5" fill="#FFFFFF" stroke="#18181B" strokeWidth="3" />
          <circle cx={mood === "thinking" ? "39" : "37"} cy="50" r="3" fill="#18181B" />
          <circle cx={mood === "thinking" ? "65" : "63"} cy="50" r="3" fill="#18181B" />
        </>
      )}
      {/* Cheeks */}
      <ellipse cx="27" cy="61" rx="5" ry="3.2" fill={m.cheek} opacity="0.9" />
      <ellipse cx="73" cy="61" rx="5" ry="3.2" fill={m.cheek} opacity="0.9" />
      {/* Mouth */}
      {mood === "happy" || mood === "detective" ? (
        <path
          d="M39 65 Q50 76 61 65"
          fill="none"
          stroke="#18181B"
          strokeWidth="4"
          strokeLinecap="round"
        />
      ) : mood === "thinking" ? (
        <path d="M41 68 L59 66" fill="none" stroke="#18181B" strokeWidth="4" strokeLinecap="round" />
      ) : (
        <path
          d="M40 71 Q50 62 60 71"
          fill="none"
          stroke="#18181B"
          strokeWidth="4"
          strokeLinecap="round"
        />
      )}
      {/* Magnifier badge on detective mode */}
      {mood === "detective" && (
        <g transform="translate(65, 62)">
          <circle cx="11" cy="11" r="10" fill="#FFFFFF" stroke="#18181B" strokeWidth="3.5" />
          <circle cx="11" cy="11" r="5" fill="#BFDBFE" />
          <line x1="18" y1="18" x2="26" y2="26" stroke="#18181B" strokeWidth="4.5" strokeLinecap="round" />
        </g>
      )}
      {/* Exclamation shield on stop mode */}
      {mood === "stop" && (
        <g transform="translate(68, 60)">
          <circle cx="12" cy="12" r="12" fill="#FBBF24" stroke="#18181B" strokeWidth="3.5" />
          <line x1="12" y1="6" x2="12" y2="13" stroke="#18181B" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="12" cy="18" r="2" fill="#18181B" />
        </g>
      )}
    </svg>
  );
}
