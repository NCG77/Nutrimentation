import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { lookupProductByBarcode } from "@/app/lib/productLookup";
import { scoreProduct } from "@/app/lib/scoring";
import { barcodeSchema } from "@/app/lib/validation";
import { BrandHeader } from "@/app/components/ui/BrandHeader";
import { MascotBadge } from "@/app/components/ui/MascotBadge";
import { StoryMeters } from "@/app/components/ui/StoryMeters";
import { DisclaimerBanner, VerdictPill } from "@/app/components/ui/Guardrails";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ barcode: string }>;
}): Promise<Metadata> {
  const { barcode } = await params;
  if (!barcodeSchema.safeParse(barcode).success) {
    return { title: "Product Not Found" };
  }
  const product = await lookupProductByBarcode(barcode);
  if (!product) {
    return { title: `Barcode ${barcode} — Add Label` };
  }
  return {
    title: `${product.name} (${product.brand}) Nutrition Score`,
    description: `Check sugar teaspoons, sodium mg, ingredients & health score for ${product.name} by ${product.brand} on Nutrimentation.`,
  };
}

export default async function ProductSeoPage({
  params,
}: {
  params: Promise<{ barcode: string }>;
}) {
  const { barcode } = await params;
  if (!barcodeSchema.safeParse(barcode).success) notFound();

  const product = await lookupProductByBarcode(barcode);

  if (!product) {
    return (
      <div className="min-h-screen flex flex-col">
        <BrandHeader />
        <main id="main-content" className="flex-1 max-w-xl mx-auto px-4 pt-8 pb-16 w-full">
          <div className="tactile-card bg-white p-7 text-center space-y-4">
            <div className="flex justify-center">
              <MascotBadge mood="thinking" size={76} decorative />
            </div>
            <h1 className="text-2xl font-bold text-ink">
              We haven’t catalogued barcode {barcode} yet
            </h1>
            <p className="text-sm font-semibold text-muted">
              Sign up free and snap the back label in 2 quick photos — we never guess nutrition facts!
            </p>
            <Link href="/onboarding" className="btn-tactile btn-emerald inline-flex">
              Get Started & Snap Label
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const baseScore = scoreProduct(product, null);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    brand: { "@type": "Brand", name: product.brand },
    gtin13: product.barcode.length === 13 ? product.barcode : undefined,
    nutrition: {
      "@type": "NutritionInformation",
      calories: product.nutriments.kcal !== null ? `${product.nutriments.kcal} kcal` : undefined,
      sugarContent: product.nutriments.sugarsG !== null ? `${product.nutriments.sugarsG} g` : undefined,
      sodiumContent: product.nutriments.sodiumMg !== null ? `${product.nutriments.sodiumMg} mg` : undefined,
      proteinContent: product.nutriments.proteinG !== null ? `${product.nutriments.proteinG} g` : undefined,
      fiberContent: product.nutriments.fiberG !== null ? `${product.nutriments.fiberG} g` : undefined,
    },
  };

  return (
    <div className="min-h-screen flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <BrandHeader
        rightSlot={
          <Link href="/onboarding" className="btn-tactile btn-emerald text-xs !min-h-[40px] px-3">
            Personalize
          </Link>
        }
      />

      <main id="main-content" className="flex-1 w-full max-w-2xl mx-auto px-4 pt-4 pb-14 space-y-4">
        <section className="tactile-card bg-white p-5 space-y-4">
          {product.isStale && (
            <div className="rounded-2xl border-2 border-[#d97706] bg-[#fffbeb] px-4 py-3 text-xs font-bold text-[#78350f]">
              Older data — recipes and serving sizes can change by batch or pack size. Always double-check the physical packet.
            </div>
          )}
          <div className="flex items-start justify-between gap-3">
            <div>
              <VerdictPill tag={baseScore.tag} label={baseScore.verdictLabel} />
              <h1 className="text-2xl sm:text-3xl font-bold text-ink mt-1.5">{product.name}</h1>
              <p className="text-sm font-bold text-muted">{product.brand} • Barcode {product.barcode}</p>
            </div>
            <div
              className={`w-20 h-20 rounded-2xl border-[3px] border-ink flex flex-col items-center justify-center shrink-0 font-display font-bold ${
                baseScore.tag === "GREEN"
                  ? "bg-[#059669] text-white"
                  : baseScore.tag === "YELLOW"
                    ? "bg-[#fbbf24] text-[#18181b]"
                    : "bg-[#dc2626] text-white"
              }`}
            >
              <span className="text-3xl leading-none">{baseScore.score}</span>
              <span className="text-[10px]">/ 100</span>
            </div>
          </div>

          <p className="text-sm font-bold text-ink bg-[#fffdf7] border-2 border-[#e4e4e7] p-3.5 rounded-2xl">
            {baseScore.simpleSummary}
          </p>

          <StoryMeters nutriments={product.nutriments} />

          <div className="rounded-2xl bg-[#f5f3ff] border-2 border-ink p-4 text-center space-y-2">
            <p className="font-display font-bold text-ink">
              Want to check if this fits <em>your</em> diabetes, PCOS, kid-safe, or allergy rules?
            </p>
            <Link href="/onboarding" className="btn-tactile btn-emerald inline-flex">
              Personalize & Unlock Scanner
            </Link>
          </div>
        </section>

        <DisclaimerBanner />
      </main>
    </div>
  );
}
