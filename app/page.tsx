import Link from "next/link";
import {
  ArrowRight,
  Camera,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  Lock,
  ScanBarcode,
  Smile,
} from "lucide-react";
import { MascotBadge } from "./components/ui/MascotBadge";
import { BrandHeader } from "./components/ui/BrandHeader";
import { DisclaimerBanner } from "./components/ui/Guardrails";
import { SampleNutritionCard } from "./components/home/SampleNutritionCard";
import { LabelFactsCarousel } from "./components/home/LabelFactsCarousel";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader
        rightSlot={
          <Link href="/login" className="btn-tactile btn-white text-sm !min-h-[44px] px-4">
            Log In
          </Link>
        }
      />

      <main id="main-content" className="flex-1 w-full max-w-2xl mx-auto px-4 pt-5 pb-14 space-y-6">
        {/* Hero Storytelling Card */}
        <section className="tactile-card bg-white p-6 sm:p-8 text-center animate-stagger-1">
          <div className="flex justify-center mb-4">
            <MascotBadge mood="detective" size={108} className="animate-float-soft" />
          </div>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fbbf24] text-[#18181b] border-2 border-ink text-xs font-extrabold uppercase tracking-wide">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Built for Indian Snacks & Families
          </span>

          <h1 className="text-3xl sm:text-5xl font-bold text-ink mt-4 leading-tight">
            What’s <span className="text-[#059669]">really</span> hiding inside that packet?
          </h1>

          <p className="text-base sm:text-lg font-semibold text-muted mt-3 max-w-lg mx-auto leading-relaxed">
            Meet NutriBuddy! Spot hidden sugar spoons, sneaky salt, palm oil, and allergies in
            seconds — tailored for kids, diabetes, PCOS, and everyday families.
          </p>

          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/onboarding" className="btn-tactile btn-emerald text-lg px-7">
              Personalize & Start
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Link>
            <Link href="/pricing" className="btn-tactile btn-white text-base px-6">
              See Plans (from ₹49/mo)
            </Link>
          </div>

          <p className="text-xs font-bold text-muted mt-4">
            30 free smart stories + 10 label photo reads every month • Zero brand sponsorships
          </p>
        </section>

        {/* Interactive Sample Nutrition Facts Card */}
        <SampleNutritionCard />

        {/* Food Facts & Label-Smarts Card Carousel */}
        <LabelFactsCarousel />

        {/* How It Works in 3 Taps */}
        <section className="tactile-card bg-white p-5 sm:p-6 space-y-4 animate-stagger-4">
          <h2 className="text-xl sm:text-2xl font-bold text-ink">How NutriBuddy works in 3 taps</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="tactile-card-soft p-4">
              <div className="w-10 h-10 rounded-xl bg-[#fbbf24] border-2 border-ink flex items-center justify-center mb-2">
                <Smile className="w-5 h-5 text-[#18181b]" aria-hidden="true" />
              </div>
              <p className="font-display font-bold text-ink">1. Pick Your Goals</p>
              <p className="text-xs font-semibold text-muted mt-1">
                Kid-safe, diabetes, PCOS, veg/vegan, or severe allergies in 30 seconds.
              </p>
            </div>
            <div className="tactile-card-soft p-4">
              <div className="w-10 h-10 rounded-xl bg-[#059669] border-2 border-ink flex items-center justify-center mb-2">
                <ScanBarcode className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              <p className="font-display font-bold text-ink">2. Scan Any Pack</p>
              <p className="text-xs font-semibold text-muted mt-1">
                Scan the barcode — or snap the back label if we haven’t met it yet.
              </p>
            </div>
            <div className="tactile-card-soft p-4">
              <div className="w-10 h-10 rounded-xl bg-[#2563eb] border-2 border-ink flex items-center justify-center mb-2">
                <CheckCircle2 className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              <p className="font-display font-bold text-ink">3. Spot Better Swaps</p>
              <p className="text-xs font-semibold text-muted mt-1">
                Get clear spoon & salt meters plus healthier everyday Indian alternatives.
              </p>
            </div>
          </div>
        </section>

        {/* Feature & Trust Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="tactile-card p-4 bg-[#ecfdf5]">
            <ShieldAlert className="w-7 h-7 text-[#dc2626] mb-2" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink">Allergy Guardrail</h2>
            <p className="text-sm font-semibold text-muted mt-1">
              Spots Indian terms like <em>mungfali</em>, <em>maida</em> & <em>whey</em> — always free and loud.
            </p>
          </div>
          <div className="tactile-card p-4 bg-[#fffbeb]">
            <Camera className="w-7 h-7 text-[#b45309] mb-2" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink">Missing? Snap It!</h2>
            <p className="text-sm font-semibold text-muted mt-1">
              Never guesses nutrition facts. Snap the back label for a quick read you confirm.
            </p>
          </div>
          <div className="tactile-card p-4 bg-[#eff6ff]">
            <Lock className="w-7 h-7 text-[#1d4ed8] mb-2" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink">Private by Design</h2>
            <p className="text-sm font-semibold text-muted mt-1">
              Export or erase your data anytime. Your name & email never leave your account.
            </p>
          </div>
        </section>

        <DisclaimerBanner />

        <footer className="text-center text-xs font-bold text-muted flex flex-wrap justify-center gap-4 pt-2">
          <Link href="/privacy" className="min-h-[40px] inline-flex items-center underline underline-offset-4 hover:text-ink">
            Privacy Policy (DPDP)
          </Link>
          <Link href="/terms" className="min-h-[40px] inline-flex items-center underline underline-offset-4 hover:text-ink">
            Terms & Disclaimer
          </Link>
          <Link href="/pricing" className="min-h-[40px] inline-flex items-center underline underline-offset-4 hover:text-ink">
            Pricing
          </Link>
        </footer>
      </main>
    </div>
  );
}
