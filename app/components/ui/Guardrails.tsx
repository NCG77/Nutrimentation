import React from "react";
import { ShieldAlert, CheckCircle2, AlertTriangle } from "lucide-react";
import { AllergenMatch, VerdictTag } from "@/app/lib/types";

export function DisclaimerBanner({ compact = false }: { compact?: boolean }) {
  return (
    <aside
      aria-label="Educational nutrition disclaimer"
      className={`rounded-2xl border-2 border-[#d4d0c5] bg-[#f5f2e8] text-[#3f3f46] flex items-start gap-2.5 ${
        compact ? "px-3.5 py-2.5 text-xs" : "px-4 py-3 text-sm"
      }`}
    >
      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#b45309]" aria-hidden="true" />
      <p className="leading-snug font-medium">
        <strong>Educational food check only</strong> — not medical advice or diagnosis. Always
        double-check the physical packet for severe allergies or medical diets.
      </p>
    </aside>
  );
}

export function AllergenStopBanner({ matches }: { matches: AllergenMatch[] }) {
  if (!matches || matches.length === 0) return null;
  return (
    <div
      role="alert"
      className="tactile-card !bg-[#fef2f2] !border-[#991b1b] p-4 flex items-start gap-3 animate-pop-in animate-shield-pulse"
    >
      <div className="w-11 h-11 rounded-2xl bg-[#dc2626] text-white border-2 border-ink flex items-center justify-center shrink-0">
        <ShieldAlert className="w-6 h-6" aria-hidden="true" />
      </div>
      <div>
        <h3 className="text-lg font-bold text-[#991b1b] leading-tight">
          STOP! Possible Allergen Inside
        </h3>
        <p className="text-sm font-bold text-[#7f1d1d] mt-1">
          Detected: {matches.map((m) => `${m.label} (“${m.matchedTerm}”)`).join(", ")}
        </p>
        <p className="text-xs font-semibold text-[#7f1d1d] mt-1">
          We ALWAYS show this alert — even when the snack scores high on nutrition. Verify the
          actual packet before eating.
        </p>
      </div>
    </div>
  );
}

export function VerdictPill({ tag, label }: { tag: VerdictTag; label: string }) {
  if (tag === "GREEN") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#059669] text-white border-2 border-ink text-xs font-bold">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        {label}
      </span>
    );
  }
  if (tag === "YELLOW") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fbbf24] text-[#18181b] border-2 border-ink text-xs font-bold">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#dc2626] text-white border-2 border-ink text-xs font-bold">
      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}
