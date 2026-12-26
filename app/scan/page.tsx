"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Clock,
  FileImage,
  Search,
  Sparkles,
  ArrowLeft,
  ChevronRight,
  BookOpen,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { apiFetch, ApiClientError } from "@/app/lib/apiClient";
import { getByokHeaders } from "@/app/lib/byokStorage";
import { evaluateQuotaDecision, resolveActivePlan } from "@/app/lib/entitlements";
import { loadLocalProductCache, saveLocalProductCache } from "@/app/lib/localProductCache";
import {
  loadLocalScanHistory,
  saveLocalScanHistoryItem,
  toggleLocalScanFavorite,
} from "@/app/lib/localHistory";
import { loadOnboardingDraft } from "@/app/lib/onboardingDraft";
import { scoreProduct } from "@/app/lib/scoring";
import { AISummary, ProductRecord, ScanHistoryItem, UserProfile } from "@/app/lib/types";
import { ProductVerdictCard } from "@/app/components/ProductVerdictCard";
import { LabelFactsCarousel } from "@/app/components/home/LabelFactsCarousel";
import { BrandHeader } from "@/app/components/ui/BrandHeader";
import { BottomNav } from "@/app/components/ui/BottomNav";
import { MascotBadge } from "@/app/components/ui/MascotBadge";
import { ModalDialog } from "@/app/components/ui/ModalDialog";

// Lazy-load heavy camera scanner and OCR flows so /scan loads fast on older phones.
const BarcodeScanner = dynamic(
  () => import("@/app/components/BarcodeScanner").then((m) => m.BarcodeScanner),
  {
    ssr: false,
    loading: () => (
      <div className="tactile-card p-6 bg-white text-center text-sm font-bold text-muted">
        Loading camera scanner…
      </div>
    ),
  }
);

const LabelOcrFlow = dynamic(
  () => import("@/app/components/LabelOcrFlow").then((m) => m.LabelOcrFlow),
  {
    ssr: false,
    loading: () => (
      <div className="tactile-card p-6 bg-white text-center text-sm font-bold text-muted">
        Loading label reader…
      </div>
    ),
  }
);

const DEFAULT_FALLBACK_PROFILE: UserProfile = {
  id: "primary",
  name: "Me",
  avatarEmoji: "🌟",
  type: "adult",
  dietTypes: [],
  allergens: [],
  customConcerns: "",
  readingLevel: "simple",
};

const QUICK_TRY_SNACKS = [
  { barcode: "8901491101837", emoji: "🥔", label: "Lay's Classic Salted" },
  { barcode: "8901058851298", emoji: "🍜", label: "Maggi Masala Noodles" },
];

export default function ScanPage() {
  const { user, account, profiles, activeProfile, loading, switchProfile, refreshAccount } =
    useAuth();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [barcode, setBarcode] = useState("");
  const [showScanner, setShowScanner] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [networkRetryBarcode, setNetworkRetryBarcode] = useState<string | null>(null);

  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [offlineCopy, setOfflineCopy] = useState(false);
  const [swaps, setSwaps] = useState<ProductRecord[]>([]);
  const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null);
  const [showOcr, setShowOcr] = useState(false);

  const [aiSummary, setAiSummary] = useState<AISummary | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [savedScanId, setSavedScanId] = useState<string | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [recentScans, setRecentScans] = useState<ScanHistoryItem[]>([]);

  // Strictly gate /scan behind authentication; send new visitors through onboarding first!
  useEffect(() => {
    if (!loading && !user) {
      const draft = loadOnboardingDraft();
      router.replace(draft ? "/login" : "/onboarding");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    setRecentScans(loadLocalScanHistory(user.uid, 4));
  }, [user]);

  const activePlan = resolveActivePlan(account?.plan, account?.planExpiresAt);
  const storyQuota = evaluateQuotaDecision(activePlan, account?.usage, "ai");

  const score = useMemo(
    () => (product ? scoreProduct(product, activeProfile) : null),
    [product, activeProfile]
  );

  const persistScan = useCallback(
    (prod: ProductRecord) => {
      if (!user) return;
      saveLocalProductCache(prod);
      const sc = scoreProduct(prod, activeProfile);
      const saved = saveLocalScanHistoryItem(user.uid, {
        barcode: prod.barcode,
        productName: prod.name,
        brand: prod.brand,
        imageUrl: null,
        score: sc.score,
        tag: sc.tag,
        profileId: activeProfile?.id || "primary",
        favorite: false,
        allergenAlert: sc.allergenAlert,
        aiSummarySnapshot: null,
        scannedAt: new Date().toISOString(),
      });
      setSavedScanId(saved.id);
      setFavorite(saved.favorite);
      setRecentScans(loadLocalScanHistory(user.uid, 4));
    },
    [user, activeProfile]
  );

  const requestAiSummary = useCallback(
    async (targetProduct: ProductRecord) => {
      const profileForStory = activeProfile ?? DEFAULT_FALLBACK_PROFILE;
      if (account?.consent?.aiProcessing === false) {
        setAiNotice("Smart stories are off in your DPDP Privacy settings. Showing instant rule check!");
        return;
      }

      setAiLoading(true);
      setAiNotice(null);
      try {
        const body = {
          barcode: targetProduct.barcode,
          profile: {
            type: profileForStory.type,
            dietTypes: profileForStory.dietTypes,
            allergens: profileForStory.allergens,
            customConcerns: profileForStory.customConcerns,
            readingLevel: profileForStory.readingLevel,
          },
          ...(targetProduct.source !== "open-food-facts"
            ? {
                product: {
                  barcode: targetProduct.barcode,
                  name: targetProduct.name,
                  brand: targetProduct.brand,
                  category: targetProduct.category,
                  ingredientsText: targetProduct.ingredientsText,
                  allergensText: targetProduct.allergensText,
                  nutriments: targetProduct.nutriments,
                },
              }
            : {}),
        };
        const res = await apiFetch<{ success: boolean; summary: AISummary }>("/api/summarize", {
          method: "POST",
          timeoutMs: 15000,
          headers: getByokHeaders("text"),
          body: JSON.stringify(body),
        });
        setAiSummary(res.summary);
        refreshAccount();
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 402) {
          setAiNotice("Monthly smart story limit reached! Upgrade to Care+ (₹49/mo) for more.");
          setUpgradeModalOpen(true);
        } else if (err instanceof ApiClientError && err.code === "NO_CONSENT") {
          setAiNotice("Enable Smart Story Consent in Profile anytime for custom stories.");
        } else if (err instanceof ApiClientError && err.message) {
          setAiNotice(err.message);
        } else {
          setAiNotice("NutriBuddy storyteller is taking a quick nap — showing instant rule check!");
        }
      } finally {
        setAiLoading(false);
      }
    },
    [activeProfile, account?.consent?.aiProcessing, refreshAccount]
  );

  const lookupBarcode = useCallback(
    async (rawCode: string, options: { skipCache?: boolean } = {}) => {
      const cleaned = rawCode.replace(/\D/g, "");
      if (cleaned.length < 8 || cleaned.length > 14) {
        setError("Please enter a valid 8 to 14 digit barcode number.");
        return;
      }
      setBarcode(cleaned);
      setShowScanner(false);
      setError("");
      setNetworkRetryBarcode(null);
      setProduct(null);
      setOfflineCopy(false);
      setAiSummary(null);
      setAiNotice(null);
      setNotFoundBarcode(null);
      setEditingProduct(null);
      setShowOcr(false);

      // 1) Fast local-first lookup (instant in malls and on older devices)
      if (!options.skipCache) {
        const freshCached = loadLocalProductCache(cleaned, { allowStale: false });
        if (freshCached) {
          setProduct(freshCached.product);
          setSwaps([]);
          persistScan(freshCached.product);
          return;
        }
      }

      const staleCached = loadLocalProductCache(cleaned, { allowStale: true });

      setBusy(true);
      try {
        const res = await apiFetch<{
          success: boolean;
          found: boolean;
          isStale?: boolean;
          product: ProductRecord;
          swaps: ProductRecord[];
        }>(`/api/products/${cleaned}`, { timeoutMs: 8000 });
        const loaded: ProductRecord = {
          ...res.product,
          isStale: Boolean(res.isStale || res.product.isStale),
        };
        setProduct(loaded);
        setSwaps(res.swaps || []);
        persistScan(loaded);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) {
          // Honestly not in catalog (e.g., local Indian snack / new sachet)
          setNotFoundBarcode(cleaned);
          setShowOcr(true);
        } else if (staleCached) {
          // Slow/offline in mall — fall back cleanly to stale local copy
          setProduct(staleCached.product);
          setOfflineCopy(true);
          setSwaps([]);
          persistScan(staleCached.product);
        } else {
          // Honest network error (do NOT mislabel as "not found")
          setNetworkRetryBarcode(cleaned);
          setError(
            err instanceof Error
              ? err.message
              : "Could not reach product database. Retry or snap the back label offline!"
          );
        }
      } finally {
        setBusy(false);
      }
    },
    [persistScan]
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      // Dynamic import so html5-qrcode isn't parsed until user picks a photo
      const { decodeBarcodeFromFile } = await import("@/app/components/BarcodeScanner");
      const decoded = await decodeBarcodeFromFile(file);
      if (decoded) {
        await lookupBarcode(decoded);
      } else {
        setNotFoundBarcode(barcode.replace(/\D/g, "") || "");
        setEditingProduct(null);
        setShowOcr(true);
      }
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleToggleFavorite = () => {
    if (!user || !savedScanId) return;
    const next = !favorite;
    setFavorite(next);
    toggleLocalScanFavorite(user.uid, savedScanId, next);
    setRecentScans(loadLocalScanHistory(user.uid, 4));
  };

  const resetToScanner = () => {
    setProduct(null);
    setOfflineCopy(false);
    setAiSummary(null);
    setAiNotice(null);
    setNotFoundBarcode(null);
    setEditingProduct(null);
    setShowOcr(false);
    setNetworkRetryBarcode(null);
    setError("");
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-4">
        <MascotBadge mood="detective" size={76} className="animate-float-soft" />
        <p className="font-display text-lg font-bold text-ink">Getting your snack shield ready…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col pb-24">
      <BrandHeader
        rightSlot={
          <Link
            href="/pricing"
            className="text-xs font-extrabold px-3 py-1.5 rounded-full bg-[#f5f3ff] border-2 border-ink text-[#6d28d9] inline-flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {storyQuota.remaining} stories left
          </Link>
        }
      />

      <main id="main-content" className="flex-1 w-full max-w-2xl mx-auto px-4 pt-2 space-y-4">
        {/* Active Profile Switcher Strip */}
        {profiles.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {profiles.map((p) => {
              const selected = p.id === activeProfile?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => switchProfile(p.id)}
                  aria-pressed={selected}
                  className={`shrink-0 min-h-[42px] px-3.5 rounded-full border-2 font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer ${
                    selected
                      ? "bg-[#fbbf24] text-[#18181b] border-ink border-b-4"
                      : "bg-white text-ink border-[#d4d0c5]"
                  }`}
                >
                  <span aria-hidden="true">{p.avatarEmoji}</span>
                  <span>{p.name}</span>
                </button>
              );
            })}
            <Link
              href="/profile"
              className="shrink-0 min-h-[42px] px-3 rounded-full border-2 border-dashed border-[#a1a1aa] text-xs font-extrabold text-muted inline-flex items-center gap-1 hover:bg-white"
            >
              Edit
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* Back button when viewing result or OCR */}
        {(product || showOcr) && (
          <button
            type="button"
            onClick={resetToScanner}
            className="btn-tactile btn-white text-sm !min-h-[42px] px-4"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Scan Another Snack
          </button>
        )}

        {/* RESULT VIEW */}
        {product && score ? (
          <ProductVerdictCard
            product={product}
            score={score}
            profile={activeProfile}
            aiSummary={aiSummary}
            aiLoading={aiLoading}
            aiNotice={aiNotice}
            swaps={swaps}
            favorite={favorite}
            offlineCopy={offlineCopy}
            onToggleFavorite={savedScanId ? handleToggleFavorite : undefined}
            showAiButton={!aiSummary}
            onRequestAi={() => requestAiSummary(product)}
            onUpdateLabel={() => {
              setNotFoundBarcode(product.barcode);
              setEditingProduct(product);
              setProduct(null);
              setShowOcr(true);
            }}
          />
        ) : showOcr ? (
          /* HONEST NOT-FOUND / LABEL OCR / UPDATE FLOW */
          <LabelOcrFlow
            barcode={notFoundBarcode || ""}
            initialProduct={editingProduct}
            onCancel={resetToScanner}
            onQuotaHit={() => setUpgradeModalOpen(true)}
            onProductReady={(ocrProduct) => {
              setShowOcr(false);
              setEditingProduct(null);
              setOfflineCopy(false);
              setProduct(ocrProduct);
              setSwaps([]);
              persistScan(ocrProduct);
            }}
          />
        ) : (
          /* MAIN SCANNER VIEW */
          <div className="space-y-4">
            <section className="tactile-card bg-white p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-3">
                <MascotBadge mood="detective" size={62} decorative />
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-ink leading-tight">
                    Ready to check a snack?
                  </h1>
                  <p className="text-sm font-semibold text-muted">
                    Scanning for{" "}
                    <strong>
                      {activeProfile?.avatarEmoji} {activeProfile?.name || "You"}
                    </strong>{" "}
                    ({activeProfile?.allergens.length || 0} allergy shields on)
                  </p>
                </div>
              </div>

              {error && (
                <div role="alert" className="rounded-2xl border-2 border-[#dc2626] bg-[#fef2f2] px-4 py-3 text-sm font-bold text-[#7f1d1d] space-y-2">
                  <p>{error}</p>
                  {networkRetryBarcode && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => lookupBarcode(networkRetryBarcode, { skipCache: true })}
                        className="btn-tactile btn-white text-xs !min-h-[38px] px-3"
                      >
                        Retry Lookup
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNotFoundBarcode(networkRetryBarcode);
                          setEditingProduct(null);
                          setError("");
                          setShowOcr(true);
                        }}
                        className="btn-tactile btn-mango text-xs !min-h-[38px] px-3"
                      >
                        Snap / Type Label Offline
                      </button>
                    </div>
                  )}
                </div>
              )}

              {showScanner ? (
                <BarcodeScanner
                  onScan={lookupBarcode}
                  onClose={() => setShowScanner(false)}
                  onFallbackToLabel={() => {
                    setNotFoundBarcode("");
                    setEditingProduct(null);
                    setShowOcr(true);
                  }}
                />
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowScanner(true)}
                    disabled={busy}
                    className="btn-tactile btn-emerald w-full text-lg !min-h-[60px]"
                  >
                    <Camera className="w-6 h-6" aria-hidden="true" />
                    Scan Barcode Camera
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label
                      htmlFor="upload-barcode-photo"
                      className="btn-tactile btn-mango w-full text-sm cursor-pointer"
                    >
                      <FileImage className="w-4 h-4" aria-hidden="true" />
                      Upload Packet Photo
                      <input
                        id="upload-barcode-photo"
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="visually-hidden"
                        onChange={handlePhotoUpload}
                        disabled={busy}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setNotFoundBarcode("");
                        setEditingProduct(null);
                        setShowOcr(true);
                      }}
                      className="btn-tactile btn-sky w-full text-sm"
                    >
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      Snap Back Label
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 text-xs font-extrabold uppercase text-muted">
                <span className="h-[2px] flex-1 bg-[#e4e4e7]" />
                <span>or type barcode</span>
                <span className="h-[2px] flex-1 bg-[#e4e4e7]" />
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  lookupBarcode(barcode);
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <label htmlFor="manual-barcode" className="visually-hidden">
                  Barcode number (8 to 14 digits)
                </label>
                <input
                  id="manual-barcode"
                  type="text"
                  inputMode="numeric"
                  className="input-tactile flex-1"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="e.g., 8901058851298"
                  disabled={busy}
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-tactile btn-white px-6 shrink-0"
                >
                  <Search className="w-4 h-4" aria-hidden="true" />
                  {busy ? "Checking…" : "Check"}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-extrabold text-muted">Quick try:</span>
                {QUICK_TRY_SNACKS.map((snack) => (
                  <button
                    key={snack.barcode}
                    type="button"
                    disabled={busy}
                    onClick={() => lookupBarcode(snack.barcode)}
                    className="min-h-[44px] px-3.5 rounded-full border-2 border-[#d4d0c5] bg-[#fffdf7] hover:bg-[#f5f2e8] hover:border-ink text-xs font-extrabold text-ink inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <span aria-hidden="true">{snack.emoji}</span>
                    <span>{snack.label}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Recent Checks (loaded instantaneously from device storage) */}
            {recentScans.length > 0 && (
              <section className="tactile-card bg-white p-5 space-y-3 animate-stagger-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-9 h-9 rounded-xl bg-[#eff6ff] border-2 border-ink flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5 text-[#1d4ed8]" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-lg font-bold text-ink leading-tight">Recent Checks</h2>
                      <p className="text-xs font-semibold text-muted">
                        Saved locally for 30 days · opens offline too
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/history"
                    className="min-h-[44px] px-2 text-xs font-extrabold text-[#047857] inline-flex items-center gap-0.5 hover:underline shrink-0"
                  >
                    See all
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {recentScans.map((item) => {
                    const pillClass =
                      item.tag === "GREEN"
                        ? "bg-[#ecfdf5] border-[#059669] text-[#065f46]"
                        : item.tag === "RED"
                          ? "bg-[#fef2f2] border-[#dc2626] text-[#991b1b]"
                          : "bg-[#fffbeb] border-[#d97706] text-[#92400e]";
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={busy}
                        onClick={() => lookupBarcode(item.barcode)}
                        className="tactile-card-soft p-3 text-left flex items-center justify-between gap-2.5 hover:bg-[#f5f2e8] cursor-pointer disabled:opacity-50"
                      >
                        <div className="min-w-0">
                          <p className="font-display font-bold text-sm text-ink truncate">
                            {item.productName}
                          </p>
                          <p className="text-xs font-semibold text-muted truncate">
                            {item.brand}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 px-2.5 py-1 rounded-full border-2 text-xs font-extrabold tabular-nums ${pillClass}`}
                        >
                          {item.score}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Label-Smarts Cheat Cards Carousel */}
            <LabelFactsCarousel />

            {/* Daily Nutrition Quick Guide */}
            <section className="tactile-card bg-white p-5 space-y-4 animate-stagger-4">
              <div className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-xl bg-[#ecfdf5] border-2 border-ink flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5 text-[#047857]" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-ink leading-tight">
                    Daily Nutrition Quick Guide
                  </h2>
                  <p className="text-xs font-semibold text-muted">
                    Easy cheat sheet for reading any Indian snack pack
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-2xl border-2 border-[#059669] bg-[#ecfdf5] p-3">
                  <p className="font-display font-bold text-sm text-[#065f46]">72–100 · Awesome</p>
                  <p className="text-xs font-semibold text-[#064e3b] mt-0.5">
                    Everyday pick with lower sugar, salt & better ingredients.
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-[#d97706] bg-[#fffbeb] p-3">
                  <p className="font-display font-bold text-sm text-[#92400e]">45–71 · Sometimes</p>
                  <p className="text-xs font-semibold text-[#78350f] mt-0.5">
                    Mixed bag — enjoy in small portions or pair with whole foods.
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-[#dc2626] bg-[#fef2f2] p-3">
                  <p className="font-display font-bold text-sm text-[#991b1b]">0–44 · Treat Only</p>
                  <p className="text-xs font-semibold text-[#7f1d1d] mt-0.5">
                    High sugar, salt, or fats — best saved for occasional treats.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div className="rounded-2xl border-2 border-[#d4d0c5] bg-[#fffdf7] p-3">
                  <p className="text-lg leading-none" aria-hidden="true">🍬</p>
                  <p className="font-display font-bold text-sm text-ink mt-1.5">4g sugar ≈ 1 tsp</p>
                  <p className="text-xs font-semibold text-muted mt-0.5">
                    WHO suggests under 6 tsp/day of free sugar for kids.
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-[#d4d0c5] bg-[#fffdf7] p-3">
                  <p className="text-lg leading-none" aria-hidden="true">🧂</p>
                  <p className="font-display font-bold text-sm text-ink mt-1.5">1g salt ≈ 400mg Na</p>
                  <p className="text-xs font-semibold text-muted mt-0.5">
                    Daily limit: 2,000mg sodium (adults) · 1,500mg (kids).
                  </p>
                </div>
                <div className="rounded-2xl border-2 border-[#d4d0c5] bg-[#fffdf7] p-3">
                  <p className="text-lg leading-none" aria-hidden="true">🥇</p>
                  <p className="font-display font-bold text-sm text-ink mt-1.5">Check the Top 3</p>
                  <p className="text-xs font-semibold text-muted mt-0.5">
                    Ingredients are listed heaviest first on every FSSAI pack.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <ModalDialog
        open={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        title="Unlock More Snack Superpowers!"
        titleId="upgrade-modal-title"
      >
        <div className="space-y-4 text-center">
          <div className="flex justify-center">
            <MascotBadge mood="happy" size={72} decorative />
          </div>
          <p className="text-sm font-bold text-ink">
            All barcode checks & allergy STOP alerts stay <strong>free forever</strong>. Upgrade to
            <strong> Care+ at just ₹49/month</strong> for 300 smart snack stories & 60 label photo reads!
          </p>
          <div className="flex flex-col gap-2">
            <Link
              href="/pricing"
              onClick={() => setUpgradeModalOpen(false)}
              className="btn-tactile btn-emerald w-full"
            >
              See Plans — from ₹49/mo
            </Link>
            <button
              type="button"
              onClick={() => setUpgradeModalOpen(false)}
              className="btn-tactile btn-white w-full text-sm"
            >
              Keep Using Free Rules
            </button>
          </div>
        </div>
      </ModalDialog>

      <BottomNav />
    </div>
  );
}
