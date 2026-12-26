"use client";

import React, { useState } from "react";
import { Camera, CheckCircle2, Edit3, Sparkles, Upload, AlertTriangle } from "lucide-react";
import { apiFetch, ApiClientError } from "@/app/lib/apiClient";
import { getByokHeaders } from "@/app/lib/byokStorage";
import { compressImageForOcr } from "@/app/lib/imageCompress";
import { LabelOcrResult, ProductRecord } from "@/app/lib/types";
import { MascotBadge } from "./ui/MascotBadge";

interface LabelOcrFlowProps {
  barcode: string;
  onProductReady: (product: ProductRecord) => void;
  onCancel: () => void;
  onQuotaHit?: () => void;
}

interface PhotoSlot {
  mimeType: "image/jpeg";
  base64Data: string;
  previewUrl: string;
}

export function LabelOcrFlow({
  barcode,
  onProductReady,
  onCancel,
  onQuotaHit,
}: LabelOcrFlowProps) {
  const [nutritionPhoto, setNutritionPhoto] = useState<PhotoSlot | null>(null);
  const [ingredientsPhoto, setIngredientsPhoto] = useState<PhotoSlot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"snap" | "review">("snap");

  // Editable human-review fields
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("Packaged Snack");
  const [ingredientsText, setIngredientsText] = useState("");
  const [allergensText, setAllergensText] = useState("");
  const [kcal, setKcal] = useState("");
  const [sugarsG, setSugarsG] = useState("");
  const [sodiumMg, setSodiumMg] = useState("");
  const [proteinG, setProteinG] = useState("");
  const [fiberG, setFiberG] = useState("");
  const [fatG, setFatG] = useState("");
  const [saturatedFatG, setSaturatedFatG] = useState("");
  const [carbsG, setCarbsG] = useState("");
  const [servingSize, setServingSize] = useState("");
  const [shareWithCommunity, setShareWithCommunity] = useState(true);
  const [confidence, setConfidence] = useState<Record<string, "high" | "medium" | "low">>({});
  const [notes, setNotes] = useState<string[]>([]);

  const handlePhotoPick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: "nutrition" | "ingredients"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const compressed = await compressImageForOcr(file);
      if (slot === "nutrition") setNutritionPhoto(compressed);
      else setIngredientsPhoto(compressed);
    } catch {
      setError("Could not read that image. Please try a JPG or PNG photo.");
    }
  };

  const runOcr = async () => {
    const images = [nutritionPhoto, ingredientsPhoto]
      .filter((p): p is PhotoSlot => Boolean(p))
      .map((p) => ({ mimeType: p.mimeType, base64Data: p.base64Data }));
    if (images.length === 0) {
      setError("Please add at least one clear photo of the back label.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ success: boolean; extracted: LabelOcrResult }>(
        "/api/scan-label",
        {
          method: "POST",
          headers: getByokHeaders("vision"),
          body: JSON.stringify({ barcode: /^\d{8,14}$/.test(barcode) ? barcode : undefined, images }),
        }
      );

      const ex = res.extracted;
      setName(ex.productName || "");
      setBrand(ex.brand || "");
      setIngredientsText(ex.ingredientsText || "");
      setAllergensText(ex.allergensText || "");
      setKcal(ex.nutriments.kcal !== null ? String(ex.nutriments.kcal) : "");
      setSugarsG(ex.nutriments.sugarsG !== null ? String(ex.nutriments.sugarsG) : "");
      setSodiumMg(ex.nutriments.sodiumMg !== null ? String(ex.nutriments.sodiumMg) : "");
      setProteinG(ex.nutriments.proteinG !== null ? String(ex.nutriments.proteinG) : "");
      setFiberG(ex.nutriments.fiberG !== null ? String(ex.nutriments.fiberG) : "");
      setFatG(ex.nutriments.fatG !== null ? String(ex.nutriments.fatG) : "");
      setSaturatedFatG(ex.nutriments.saturatedFatG !== null ? String(ex.nutriments.saturatedFatG) : "");
      setCarbsG(ex.nutriments.carbsG !== null ? String(ex.nutriments.carbsG) : "");
      setServingSize(ex.nutriments.servingSize || "");
      setConfidence(ex.fieldConfidence || {});
      setNotes(ex.notes || []);
      setMode("review");
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 402 && onQuotaHit) {
        onQuotaHit();
      }
      setError(
        err instanceof Error
          ? err.message
          : "Could not read label photos. You can type details manually below!"
      );
    } finally {
      setLoading(false);
    }
  };

  const toNum = (v: string): number | null => {
    if (!v.trim()) return null;
    const n = Number.parseFloat(v);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please give this snack a name before checking.");
      return;
    }

    setLoading(true);
    setError("");
    const safeBarcode = /^\d{8,14}$/.test(barcode) ? barcode : `890${Date.now().toString().slice(-10)}`;

    try {
      const payload = {
        barcode: safeBarcode,
        name: name.trim(),
        brand: brand.trim() || "Unknown Brand",
        category: category.trim() || "Packaged Snack",
        ingredientsText: ingredientsText.trim(),
        allergensText: allergensText.trim(),
        shareWithCommunity,
        nutriments: {
          kcal: toNum(kcal),
          fatG: toNum(fatG),
          saturatedFatG: toNum(saturatedFatG),
          transFatG: null,
          carbsG: toNum(carbsG),
          sugarsG: toNum(sugarsG),
          proteinG: toNum(proteinG),
          fiberG: toNum(fiberG),
          sodiumMg: toNum(sodiumMg) !== null ? Math.round(toNum(sodiumMg)!) : null,
          servingSize: servingSize.trim() || null,
        },
      };

      const res = await apiFetch<{ success: boolean; product: ProductRecord }>(
        "/api/products/submit",
        { method: "POST", body: JSON.stringify(payload) }
      );
      onProductReady(res.product);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save label details.");
    } finally {
      setLoading(false);
    }
  };

  const highlightLow = (field: string) =>
    confidence[field] === "low" ? "!bg-[#fffbeb] !border-[#d97706]" : "";

  return (
    <div className="tactile-card p-5 bg-white animate-pop-in space-y-4">
      <div className="flex items-start gap-3">
        <MascotBadge mood="thinking" size={58} decorative />
        <div>
          <h2 className="text-xl font-bold text-ink">
            {mode === "snap" ? "We haven’t met this snack yet!" : "Quick Check — Look Right?"}
          </h2>
          <p className="text-sm font-semibold text-muted mt-0.5">
            {mode === "snap"
              ? "We never guess nutrition facts. Snap the back label in 1–2 quick photos — or type it in."
              : "Review what NutriBuddy spotted. Yellow boxes mean blurry print — fix anything that looks off!"}
          </p>
          {barcode && (
            <p className="text-xs font-extrabold text-[#047857] mt-1">
              Barcode: {barcode}
            </p>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-2xl border-2 border-[#dc2626] bg-[#fef2f2] px-4 py-3 text-sm font-bold text-[#7f1d1d]">
          {error}
        </div>
      )}

      {mode === "snap" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label
              htmlFor="ocr-nutrition-file"
              className={`cursor-pointer rounded-2xl border-[2.5px] border-dashed border-ink p-4 flex flex-col items-center justify-center text-center min-h-[140px] transition-colors ${
                nutritionPhoto ? "bg-[#ecfdf5] border-solid border-[#059669]" : "bg-[#fffdf7] hover:bg-[#f5f2e8]"
              }`}
            >
              {nutritionPhoto ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={nutritionPhoto.previewUrl}
                  alt="Captured nutrition facts table"
                  className="max-h-24 rounded-xl border-2 border-ink mb-2 object-cover"
                />
              ) : (
                <Camera className="w-8 h-8 text-[#047857] mb-2" aria-hidden="true" />
              )}
              <span className="font-display font-bold text-ink text-sm">
                1. Nutrition Table Photo
              </span>
              <span className="text-xs font-semibold text-muted">
                {nutritionPhoto ? "Tap to retake" : "Per 100g / serving box"}
              </span>
              <input
                id="ocr-nutrition-file"
                type="file"
                accept="image/*"
                capture="environment"
                className="visually-hidden"
                onChange={(e) => handlePhotoPick(e, "nutrition")}
              />
            </label>

            <label
              htmlFor="ocr-ingredients-file"
              className={`cursor-pointer rounded-2xl border-[2.5px] border-dashed border-ink p-4 flex flex-col items-center justify-center text-center min-h-[140px] transition-colors ${
                ingredientsPhoto ? "bg-[#ecfdf5] border-solid border-[#059669]" : "bg-[#fffdf7] hover:bg-[#f5f2e8]"
              }`}
            >
              {ingredientsPhoto ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={ingredientsPhoto.previewUrl}
                  alt="Captured ingredients list"
                  className="max-h-24 rounded-xl border-2 border-ink mb-2 object-cover"
                />
              ) : (
                <Upload className="w-8 h-8 text-[#2563eb] mb-2" aria-hidden="true" />
              )}
              <span className="font-display font-bold text-ink text-sm">
                2. Ingredients List Photo
              </span>
              <span className="text-xs font-semibold text-muted">
                {ingredientsPhoto ? "Tap to retake" : "Catches hidden sugar & allergies"}
              </span>
              <input
                id="ocr-ingredients-file"
                type="file"
                accept="image/*"
                capture="environment"
                className="visually-hidden"
                onChange={(e) => handlePhotoPick(e, "ingredients")}
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={runOcr}
              disabled={loading || (!nutritionPhoto && !ingredientsPhoto)}
              className="btn-tactile btn-emerald flex-1"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              {loading ? "Reading label…" : "Read Label Photo"}
            </button>
            <button
              type="button"
              onClick={() => setMode("review")}
              className="btn-tactile btn-white"
            >
              <Edit3 className="w-4 h-4" aria-hidden="true" />
              Type Manually
            </button>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="w-full text-sm font-bold text-muted underline underline-offset-4 py-2 cursor-pointer"
          >
            Back to scanner
          </button>
        </div>
      ) : (
        <form onSubmit={handleConfirm} className="space-y-3">
          {notes.length > 0 && (
            <div className="rounded-xl border-2 border-[#d97706] bg-[#fffbeb] p-3 text-xs font-bold text-[#78350f] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <ul className="space-y-0.5">
                {notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ocr-name" className="block text-xs font-extrabold mb-1">
                Product Name *
              </label>
              <input
                id="ocr-name"
                className="input-tactile"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Masala Oats"
                required
              />
            </div>
            <div>
              <label htmlFor="ocr-brand" className="block text-xs font-extrabold mb-1">
                Brand
              </label>
              <input
                id="ocr-brand"
                className="input-tactile"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., Saffola"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label htmlFor="ocr-kcal" className="block text-xs font-extrabold mb-1">
                Calories (kcal)
              </label>
              <input
                id="ocr-kcal"
                type="number"
                step="any"
                min="0"
                className={`input-tactile ${highlightLow("kcal")}`}
                value={kcal}
                onChange={(e) => setKcal(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="ocr-sugar" className="block text-xs font-extrabold mb-1">
                Sugar (g)
              </label>
              <input
                id="ocr-sugar"
                type="number"
                step="any"
                min="0"
                className={`input-tactile ${highlightLow("sugarsG")}`}
                value={sugarsG}
                onChange={(e) => setSugarsG(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="ocr-sodium" className="block text-xs font-extrabold mb-1">
                Sodium (mg)
              </label>
              <input
                id="ocr-sodium"
                type="number"
                step="any"
                min="0"
                className={`input-tactile ${highlightLow("sodiumMg")}`}
                value={sodiumMg}
                onChange={(e) => setSodiumMg(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="ocr-protein" className="block text-xs font-extrabold mb-1">
                Protein (g)
              </label>
              <input
                id="ocr-protein"
                type="number"
                step="any"
                min="0"
                className="input-tactile"
                value={proteinG}
                onChange={(e) => setProteinG(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="ocr-fiber" className="block text-xs font-extrabold mb-1">
                Fiber (g)
              </label>
              <input
                id="ocr-fiber"
                type="number"
                step="any"
                min="0"
                className="input-tactile"
                value={fiberG}
                onChange={(e) => setFiberG(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="ocr-fat" className="block text-xs font-extrabold mb-1">
                Total Fat (g)
              </label>
              <input
                id="ocr-fat"
                type="number"
                step="any"
                min="0"
                className="input-tactile"
                value={fatG}
                onChange={(e) => setFatG(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="ocr-satfat" className="block text-xs font-extrabold mb-1">
                Sat. Fat (g)
              </label>
              <input
                id="ocr-satfat"
                type="number"
                step="any"
                min="0"
                className="input-tactile"
                value={saturatedFatG}
                onChange={(e) => setSaturatedFatG(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="ocr-carbs" className="block text-xs font-extrabold mb-1">
                Carbs (g)
              </label>
              <input
                id="ocr-carbs"
                type="number"
                step="any"
                min="0"
                className="input-tactile"
                value={carbsG}
                onChange={(e) => setCarbsG(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="ocr-ingredients" className="block text-xs font-extrabold mb-1">
              Ingredients List
            </label>
            <textarea
              id="ocr-ingredients"
              rows={3}
              className={`input-tactile min-h-[84px] ${highlightLow("ingredientsText")}`}
              value={ingredientsText}
              onChange={(e) => setIngredientsText(e.target.value)}
              placeholder="Copy or verify ingredients from the pack..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="ocr-allergens" className="block text-xs font-extrabold mb-1">
                Allergen Warnings (optional)
              </label>
              <input
                id="ocr-allergens"
                className="input-tactile"
                value={allergensText}
                onChange={(e) => setAllergensText(e.target.value)}
                placeholder="e.g., Contains milk, wheat"
              />
            </div>
            <div>
              <label htmlFor="ocr-category" className="block text-xs font-extrabold mb-1">
                Snack Type
              </label>
              <input
                id="ocr-category"
                className="input-tactile"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g., Biscuits, Noodles"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#f5f2e8] border-2 border-[#d4d0c5] cursor-pointer text-xs font-bold text-ink">
            <input
              type="checkbox"
              checked={shareWithCommunity}
              onChange={(e) => setShareWithCommunity(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#059669]"
            />
            <span>
              Submit this label for review to help other Indian families scan it faster next time!
            </span>
          </label>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button type="submit" disabled={loading} className="btn-tactile btn-emerald flex-1">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {loading ? "Checking…" : "Confirm & Check Snack"}
            </button>
            <button
              type="button"
              onClick={() => setMode("snap")}
              className="btn-tactile btn-white"
            >
              Retake Photo
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
