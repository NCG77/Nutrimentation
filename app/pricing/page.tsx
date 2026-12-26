"use client";

import React, { useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { Check, Sparkles, Camera, KeyRound } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { apiFetch } from "@/app/lib/apiClient";
import { BillingSku, PLANS, resolveActivePlan } from "@/app/lib/entitlements";
import { BrandHeader } from "@/app/components/ui/BrandHeader";
import { BottomNav } from "@/app/components/ui/BottomNav";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export default function PricingPage() {
  const { user, account, refreshAccount } = useAuth();
  const router = useRouter();
  const [billing, setBilling] = useState<"annual" | "monthly">("annual");
  const [busySku, setBusySku] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const activePlan = resolveActivePlan(account?.plan, account?.planExpiresAt);

  const startCheckout = async (sku: BillingSku["id"]) => {
    if (!user) {
      router.push("/onboarding");
      return;
    }
    setMessage(null);
    setBusySku(sku);
    try {
      const order = await apiFetch<{
        success: boolean;
        orderId: string;
        amount: number;
        currency: string;
        keyId: string;
        skuLabel: string;
      }>("/api/billing/create-order", {
        method: "POST",
        body: JSON.stringify({ sku }),
      });

      if (!window.Razorpay) {
        setMessage({
          type: "err",
          text: "Checkout script is still loading. Please tap again in a second.",
        });
        return;
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Nutrimentation",
        description: order.skuLabel,
        order_id: order.orderId,
        prefill: { email: user.email || undefined },
        theme: { color: "#059669" },
        handler: async () => {
          setMessage({
            type: "ok",
            text: "Payment received! Unlocking your plan now (takes a few seconds)…",
          });
          setTimeout(() => refreshAccount(), 2500);
        },
      });
      rzp.open();
    } catch (err) {
      setMessage({
        type: "err",
        text: err instanceof Error ? err.message : "Could not open checkout right now.",
      });
    } finally {
      setBusySku(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col pb-24">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      <BrandHeader
        rightSlot={
          !user ? (
            <Link href="/login" className="btn-tactile btn-white text-xs !min-h-[44px] px-3">
              Log In
            </Link>
          ) : undefined
        }
      />

      <main id="main-content" className="flex-1 w-full max-w-2xl mx-auto px-4 pt-3 space-y-5">
        <div className="text-center space-y-2 animate-stagger-1">
          <h1 className="text-3xl sm:text-4xl font-bold text-ink">
            Simple, Pocket-Friendly Plans
          </h1>
          <p className="text-sm sm:text-base font-semibold text-muted">
            Barcode checks & allergy STOP alerts stay <strong>free forever</strong>. Zero sneaky ads.
          </p>

          <div
            className="inline-flex p-1 rounded-2xl bg-white border-[2.5px] border-ink mt-2"
            role="group"
            aria-label="Billing interval"
          >
            <button
              type="button"
              onClick={() => setBilling("annual")}
              aria-pressed={billing === "annual"}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-extrabold cursor-pointer ${
                billing === "annual" ? "bg-[#fbbf24] text-[#18181b] border-2 border-ink" : "text-muted"
              }`}
            >
              Yearly (Save 32%+)
            </button>
            <button
              type="button"
              onClick={() => setBilling("monthly")}
              aria-pressed={billing === "monthly"}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-extrabold cursor-pointer ${
                billing === "monthly" ? "bg-[#fbbf24] text-[#18181b] border-2 border-ink" : "text-muted"
              }`}
            >
              Monthly
            </button>
          </div>
        </div>

        {message && (
          <div
            role="alert"
            className={`rounded-2xl border-2 px-4 py-3 text-sm font-bold ${
              message.type === "ok"
                ? "bg-[#ecfdf5] border-[#059669] text-[#065f46]"
                : "bg-[#fef2f2] border-[#dc2626] text-[#7f1d1d]"
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 animate-stagger-2">
          {/* Free */}
          <div className="tactile-card bg-white p-5 flex flex-col">
            <h2 className="text-xl font-bold text-ink">{PLANS.free.name}</h2>
            <p className="text-xs font-semibold text-muted mt-0.5">{PLANS.free.tagline}</p>
            <p className="font-display text-4xl font-bold text-ink mt-3">
              ₹0<span className="text-sm font-bold text-muted"> / forever</span>
            </p>
            <ul className="space-y-2 text-sm font-semibold text-ink my-4 flex-1">
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" /> Unlimited rule-based scans</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" /> Allergen STOP alerts</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" /> 30 smart stories / mo</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" /> 10 label photo reads / mo</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" /> 100 own-key scans / mo</li>
            </ul>
            <Link
              href={user ? "/scan" : "/onboarding"}
              className="btn-tactile btn-white w-full text-sm"
            >
              {activePlan === "free" && user ? "Current Plan" : "Start Free"}
            </Link>
          </div>

          {/* Care+ */}
          <div className="tactile-card bg-[#ecfdf5] p-5 flex flex-col relative">
            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-[#fbbf24] border-2 border-ink text-[11px] font-extrabold uppercase whitespace-nowrap">
              Most Popular
            </span>
            <h2 className="text-xl font-bold text-ink flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#047857]" aria-hidden="true" />
              {PLANS.care_plus.name}
            </h2>
            <p className="text-xs font-semibold text-muted mt-0.5">{PLANS.care_plus.tagline}</p>
            <p className="font-display text-4xl font-bold text-ink mt-3">
              {billing === "annual" ? "₹399" : "₹49"}
              <span className="text-sm font-bold text-muted">
                {billing === "annual" ? " / year (~₹33/mo)" : " / month"}
              </span>
            </p>
            <ul className="space-y-2 text-sm font-semibold text-ink my-4 flex-1">
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" /> Everything in Free</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" /> 300 smart stories / mo</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" /> 60 label photo reads / mo</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" /> 500 own-key scans / mo</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" /> Unlimited history & compare</li>
            </ul>
            <button
              type="button"
              disabled={busySku !== null}
              onClick={() =>
                startCheckout(billing === "annual" ? "care_plus_annual" : "care_plus_monthly")
              }
              className="btn-tactile btn-emerald w-full text-sm"
            >
              {activePlan === "care_plus"
                ? "Active — Extend Plan"
                : busySku?.startsWith("care_plus")
                  ? "Opening UPI…"
                  : `Get Care+ (${billing === "annual" ? "₹399/yr" : "₹49/mo"})`}
            </button>
          </div>

          {/* Family Shield */}
          <div className="tactile-card bg-white p-5 flex flex-col">
            <h2 className="text-xl font-bold text-ink">{PLANS.family_shield.name}</h2>
            <p className="text-xs font-semibold text-muted mt-0.5">{PLANS.family_shield.tagline}</p>
            <p className="font-display text-4xl font-bold text-ink mt-3">
              {billing === "annual" ? "₹699" : "₹99"}
              <span className="text-sm font-bold text-muted">
                {billing === "annual" ? " / year (~₹58/mo)" : " / month"}
              </span>
            </p>
            <ul className="space-y-2 text-sm font-semibold text-ink my-4 flex-1">
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#2563eb] shrink-0 mt-0.5" /> Up to 5 family profiles</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#2563eb] shrink-0 mt-0.5" /> 600 smart stories / mo</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#2563eb] shrink-0 mt-0.5" /> 120 label photo reads / mo</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#2563eb] shrink-0 mt-0.5" /> 1,000 own-key scans / mo</li>
              <li className="flex gap-2"><Check className="w-4 h-4 text-[#2563eb] shrink-0 mt-0.5" /> Priority label review</li>
            </ul>
            <button
              type="button"
              disabled={busySku !== null}
              onClick={() =>
                startCheckout(
                  billing === "annual" ? "family_shield_annual" : "family_shield_monthly"
                )
              }
              className="btn-tactile btn-sky w-full text-sm"
            >
              {activePlan === "family_shield"
                ? "Active — Extend Plan"
                : busySku?.startsWith("family_shield")
                  ? "Opening UPI…"
                  : `Get Family (${billing === "annual" ? "₹699/yr" : "₹99/mo"})`}
            </button>
          </div>
        </div>

        {/* Own-key callout */}
        <section className="tactile-card bg-[#eff6ff] p-5 flex items-start gap-3 animate-stagger-3">
          <div className="w-11 h-11 rounded-2xl bg-[#2563eb] text-white border-2 border-ink flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-ink">Bring Your Own Key — 100 Free/mo</h2>
            <p className="text-sm font-semibold text-muted mt-0.5">
              Power users can plug in a personal key inside <strong>Profile</strong> for up to{" "}
              <strong>100 free scans each month</strong>. Need more? Care+ starts at just ₹49/mo.
            </p>
          </div>
        </section>

        {/* One-time Label Photo top-up pack */}
        <section className="tactile-card bg-[#fffbeb] p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-stagger-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#fbbf24] border-2 border-ink flex items-center justify-center shrink-0">
              <Camera className="w-5 h-5 text-[#18181b]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-ink">Just need extra label reads?</h2>
              <p className="text-sm font-semibold text-muted">
                One-time pack of <strong>30 Label Photo Reads for ₹29</strong> — credits never expire!
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busySku !== null}
            onClick={() => startCheckout("ocr_pack_15")}
            className="btn-tactile btn-mango shrink-0 w-full sm:w-auto text-sm"
          >
            {busySku === "ocr_pack_15" ? "Opening…" : "Buy 30 Reads — ₹29"}
          </button>
        </section>

        <p className="text-center text-xs font-bold text-muted">
          Payments powered securely by Razorpay (UPI, cards, netbanking). Health scores are never sold to brands.
        </p>
      </main>

      {user && <BottomNav />}
    </div>
  );
}
