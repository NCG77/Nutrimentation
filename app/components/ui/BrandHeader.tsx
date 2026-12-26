"use client";

import React from "react";
import Link from "next/link";
import { MascotBadge } from "./MascotBadge";

export function BrandHeader({ rightSlot }: { rightSlot?: React.ReactNode }) {
  return (
    <header className="w-full max-w-2xl mx-auto px-4 pt-4 pb-2 flex items-center justify-between gap-3">
      <Link href="/" className="inline-flex items-center gap-2.5 group">
        <MascotBadge mood="detective" size={44} decorative />
        <div className="leading-tight">
          <span className="font-display text-xl font-bold text-ink block">
            Nutrimentation
          </span>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#047857] block">
            Pocket Food Detective
          </span>
        </div>
      </Link>
      {rightSlot && <div className="flex items-center gap-2">{rightSlot}</div>}
    </header>
  );
}
