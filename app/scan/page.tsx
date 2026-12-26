"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  FileImage,
  Search,
  Sparkles,
  ArrowLeft,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { apiFetch, ApiClientError } from "@/app/lib/apiClient";
import { getByokHeaders } from "@/app/lib/byokStorage";
import { evaluateQuotaDecision, resolveActivePlan } from "@/app/lib/entitlements";
import { loadOnboardingDraft } from "@/app/lib/onboardingDraft";
import { scoreProduct } from "@/app/lib/scoring";
import { saveScanToHistory, toggleScanFavorite } from "@/app/lib/userDb";
import { AISummary, ProductRecord } from "@/app/lib/types";
import { BarcodeScanner, decodeBarcodeFromFile } from "@/app/components/BarcodeScanner";
import { LabelOcrFlow } from "@/app/components/LabelOcrFlow";
import { ProductVerdictCard } from "@/app/components/ProductVerdictCard";
import { BrandHeader } from "@/app/components/ui/BrandHeader";
import { BottomNav } from "@/app/components/ui/BottomNav";
import { MascotBadge } from "@/app/components/ui/MascotBadge";
import { ModalDialog } from "@/app/components/ui/ModalDialog";

export default function ScanPage() {
  const { user, account, profiles, activeProfile, loading, switchProfile, refreshAccount } =
    useAuth();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [barcode, setBarcode] = useState("");
  const [showScanner, setShowScanner] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [product, setProduct] = useState<ProductRecord | null>(null);
  const [swaps, setSwaps] = useState<ProductRecord[]>([]);
  const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null);
  const [showOcr, setShowOcr] = useState(false);

  const [aiSummary, setAiSummary] = useState<AISummary | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [savedScanId, setSavedScanId] = useState<string | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  // Strictly gate /scan behind authentication; send new visitors through onboarding first!
  useEffect(() => {
    if (!loading && !user) {
      const draft = loadOnboardingDraft();
      router.replace(draft ? "/login" : "/onboarding");
    }
  }, [loading, user, router]);

  const activePlan = resolveActivePlan(account?.plan, account?.planExpiresAt);
  const storyQuota = evaluateQuotaDecision(activePlan, account?.usage, "ai");

  const score = useMemo(
    () => (product ? scoreProduct(product, activeProfile) : null),
    [product, activeProfile]
  );

  const persistScan = useCallback(
    async (prod: ProductRecord, summary: AISummary | null) => {
      if (!user) return;
      try {
        const sc = scoreProduct(prod, activeProfile);
        const id = await saveScanToHistory(user.uid, {
          barcode: prod.barcode,
          productName: prod.name,
          brand: prod.brand,
          imageUrl: prod.imageUrl,
          score: sc.score,
          tag: sc.tag,
          profileId: activeProfile?.id || "primary",
          favorite: false,
          allergenAlert: sc.allergenAlert,
          aiSummarySnapshot: summary,
          scannedAt: new Date().toISOString(),
        });
        setSavedScanId(id);
        setFavorite(false);
      } catch {
        // Non-blocking
      }
    },
    [user, activeProfile]
  );

  const requestAiSummary = useCallback(
    async (targetProduct: ProductRecord) => {
      if (!activeProfile) return;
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
            type: activeProfile.type,
            dietTypes: activeProfile.dietTypes,
            allergens: activeProfile.allergens,
            customConcerns: activeProfile.customConcerns,
            readingLevel: activeProfile.readingLevel,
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
    async (rawCode: string) => {
      const cleaned = rawCode.replace(/\D/g, "");
      if (cleaned.length < 8 || cleaned.length > 14) {
        setError("Please enter a valid 8 to 14 digit barcode number.");
        return;
      }
      setBarcode(cleaned);
      setShowScanner(false);
      setError("");
      setProduct(null);
      setAiSummary(null);
      setAiNotice(null);
      setNotFoundBarcode(null);
      setShowOcr(false);
      setBusy(true);

      try {
        const res = await apiFetch<{
          success: boolean;
          found: boolean;
          product: ProductRecord;
          swaps: ProductRecord[];
        }>(`/api/products/${cleaned}`);
        setProduct(res.product);
        setSwaps(res.swaps || []);
        persistScan(res.product, null);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) {
          setNotFoundBarcode(cleaned);
          setShowOcr(true);
        } else {
          setError(err instanceof Error ? err.message : "Could not check barcode.");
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
      // Zero-cost client-side barcode decode first!
      const decoded = await decodeBarcodeFromFile(file);
      if (decoded) {
        await lookupBarcode(decoded);
      } else {
        setNotFoundBarcode(barcode.replace(/\D/g, "") || "");
        setShowOcr(true);
      }
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleToggleFavorite = async () => {
    if (!user || !savedScanId) return;
    const next = !favorite;
    setFavorite(next);
    await toggleScanFavorite(user.uid, savedScanId, next).catch(() => setFavorite(!next));
  };

  const resetToScanner = () => {
    setProduct(null);
    setAiSummary(null);
    setAiNotice(null);
    setNotFoundBarcode(null);
    setShowOcr(false);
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
            onToggleFavorite={savedScanId ? handleToggleFavorite : undefined}
            showAiButton={!aiSummary}
            onRequestAi={() => requestAiSummary(product)}
          />
        ) : showOcr ? (
          /* HONEST NOT-FOUND / LABEL OCR FLOW */
          <LabelOcrFlow
            barcode={notFoundBarcode || ""}
            onCancel={resetToScanner}
            onQuotaHit={() => setUpgradeModalOpen(true)}
            onProductReady={(ocrProduct) => {
              setShowOcr(false);
              setProduct(ocrProduct);
              setSwaps([]);
              persistScan(ocrProduct, null);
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
                <div role="alert" className="rounded-2xl border-2 border-[#dc2626] bg-[#fef2f2] px-4 py-3 text-sm font-bold text-[#7f1d1d]">
                  {error}
                </div>
              )}

              {showScanner ? (
                <BarcodeScanner
                  onScan={lookupBarcode}
                  onClose={() => setShowScanner(false)}
                  onFallbackToLabel={() => {
                    setNotFoundBarcode("");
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
