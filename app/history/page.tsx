"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, Trash2, ArrowRightLeft } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import {
  deleteScanHistoryItem,
  fetchScanHistory,
  toggleScanFavorite,
} from "@/app/lib/userDb";
import { ScanHistoryItem, VerdictTag } from "@/app/lib/types";
import { BrandHeader } from "@/app/components/ui/BrandHeader";
import { BottomNav } from "@/app/components/ui/BottomNav";
import { MascotBadge } from "@/app/components/ui/MascotBadge";
import { VerdictPill } from "@/app/components/ui/Guardrails";
import { ModalDialog } from "@/app/components/ui/ModalDialog";

export default function HistoryPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<ScanHistoryItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "FAV" | VerdictTag>("ALL");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    fetchScanHistory(user.uid, 50)
      .then(setItems)
      .catch(() => {})
      .finally(() => setFetching(false));
  }, [user]);

  const filtered = items.filter((item) => {
    if (filter === "ALL") return true;
    if (filter === "FAV") return item.favorite;
    return item.tag === filter;
  });

  const toggleFav = async (item: ScanHistoryItem) => {
    if (!user) return;
    const next = !item.favorite;
    setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, favorite: next } : x)));
    await toggleScanFavorite(user.uid, item.id, next).catch(() => {});
  };

  const removeItem = async (id: string) => {
    if (!user) return;
    setItems((prev) => prev.filter((x) => x.id !== id));
    await deleteScanHistoryItem(user.uid, id).catch(() => {});
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 2
          ? [...prev, id]
          : [prev[1], id]
    );
  };

  const comparePair = compareIds
    .map((id) => items.find((x) => x.id === id))
    .filter((x): x is ScanHistoryItem => Boolean(x));

  if (loading || !user) return null;

  return (
    <div className="min-h-screen flex flex-col pb-24">
      <BrandHeader />
      <main id="main-content" className="flex-1 w-full max-w-2xl mx-auto px-4 pt-2 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-3xl font-bold text-ink">Scan History</h1>
          {comparePair.length === 2 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="btn-tactile btn-sky text-xs !min-h-[40px] px-3"
            >
              <ArrowRightLeft className="w-4 h-4" aria-hidden="true" />
              Compare (2)
            </button>
          )}
        </div>

        {/* Filter Chips */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(["ALL", "FAV", "GREEN", "YELLOW", "RED"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`shrink-0 min-h-[40px] px-3.5 rounded-full border-2 text-xs font-extrabold cursor-pointer ${
                filter === f
                  ? "bg-[#fbbf24] border-ink border-b-4 text-[#18181b]"
                  : "bg-white border-[#d4d0c5] text-ink"
              }`}
            >
              {f === "ALL"
                ? "All"
                : f === "FAV"
                  ? "❤️ Saved"
                  : f === "GREEN"
                    ? "Awesome"
                    : f === "YELLOW"
                      ? "Sometimes"
                      : "Treat / Stop"}
            </button>
          ))}
        </div>

        {fetching ? (
          <p className="text-sm font-bold text-muted py-6 text-center">Loading your scans…</p>
        ) : filtered.length === 0 ? (
          <div className="tactile-card bg-white p-8 text-center space-y-3">
            <div className="flex justify-center">
              <MascotBadge mood="detective" size={72} decorative />
            </div>
            <h2 className="text-xl font-bold text-ink">No snacks here yet!</h2>
            <p className="text-sm font-semibold text-muted">
              Scan a packet barcode to start building your family’s safe snack shelf.
            </p>
            <Link href="/scan" className="btn-tactile btn-emerald inline-flex">
              Scan First Snack
            </Link>
          </div>
        ) : (
          <ul className="space-y-3" role="list">
            {filtered.map((item) => {
              const selectedForCompare = compareIds.includes(item.id);
              return (
                <li key={item.id} className="tactile-card bg-white p-4 flex items-center gap-3">
                  <div
                    className={`w-14 h-14 rounded-2xl border-2 border-ink flex flex-col items-center justify-center shrink-0 font-display font-bold ${
                      item.tag === "GREEN"
                        ? "bg-[#059669] text-white"
                        : item.tag === "YELLOW"
                          ? "bg-[#fbbf24] text-[#18181b]"
                          : "bg-[#dc2626] text-white"
                    }`}
                  >
                    <span className="text-xl leading-none">{item.score}</span>
                    <span className="text-[9px] uppercase">/100</span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/product/${item.barcode}`}
                      className="font-display font-bold text-base text-ink hover:underline block truncate"
                    >
                      {item.productName}
                    </Link>
                    <p className="text-xs font-semibold text-muted truncate">{item.brand}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <VerdictPill
                        tag={item.tag}
                        label={item.allergenAlert ? "Allergen!" : item.tag}
                      />
                      <button
                        type="button"
                        onClick={() => toggleCompare(item.id)}
                        aria-pressed={selectedForCompare}
                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full border cursor-pointer ${
                          selectedForCompare
                            ? "bg-[#2563eb] text-white border-ink"
                            : "bg-[#f5f2e8] text-ink border-[#d4d0c5]"
                        }`}
                      >
                        {selectedForCompare ? "Comparing" : "+ Compare"}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleFav(item)}
                      aria-label={item.favorite ? `Remove ${item.productName} from saved` : `Save ${item.productName}`}
                      aria-pressed={item.favorite}
                      className="w-10 h-10 rounded-xl border-2 border-ink bg-[#fffdf7] flex items-center justify-center cursor-pointer"
                    >
                      <Heart
                        className="w-4 h-4"
                        fill={item.favorite ? "#dc2626" : "none"}
                        color={item.favorite ? "#dc2626" : "#18181b"}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label={`Delete ${item.productName} from history`}
                      className="w-10 h-10 rounded-xl border-2 border-[#d4d0c5] bg-white flex items-center justify-center cursor-pointer text-muted hover:text-[#dc2626]"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <ModalDialog
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Side-by-Side Snack Battle"
        titleId="compare-modal-title"
      >
        {comparePair.length === 2 && (
          <div className="grid grid-cols-2 gap-3 text-center">
            {comparePair.map((p) => {
              const winner = p.score >= comparePair[0].score && p.score >= comparePair[1].score;
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border-2 p-3 space-y-2 ${
                    winner ? "bg-[#ecfdf5] border-[#059669]" : "bg-white border-ink"
                  }`}
                >
                  {winner && (
                    <span className="inline-block text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#fbbf24] border border-ink">
                      Winner!
                    </span>
                  )}
                  <p className="font-display font-bold text-sm leading-tight">{p.productName}</p>
                  <p className="text-3xl font-display font-bold text-ink">{p.score}</p>
                  <VerdictPill tag={p.tag} label={p.allergenAlert ? "Allergen!" : p.tag} />
                </div>
              );
            })}
          </div>
        )}
      </ModalDialog>

      <BottomNav />
    </div>
  );
}
