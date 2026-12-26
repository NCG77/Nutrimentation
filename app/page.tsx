import Link from "next/link";
import { ArrowRight, Camera, ShieldAlert, Sparkles, CheckCircle2 } from "lucide-react";
import { MascotBadge } from "./components/ui/MascotBadge";
import { BrandHeader } from "./components/ui/BrandHeader";
import { DisclaimerBanner } from "./components/ui/Guardrails";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader
        rightSlot={
          <Link href="/login" className="btn-tactile btn-white text-sm !min-h-[42px] px-4">
            Log In
          </Link>
        }
      />

      <main id="main-content" className="flex-1 w-full max-w-2xl mx-auto px-4 pt-6 pb-14 space-y-6">
        {/* Hero Storytelling Card */}
        <section className="tactile-card bg-white p-6 sm:p-8 text-center animate-pop-in">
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
            Answer 4 quick questions first • Sign up free to unlock camera scanning
          </p>
        </section>

        {/* Mini Story Preview Card */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="tactile-card p-4 bg-[#ecfdf5]">
            <ShieldAlert className="w-7 h-7 text-[#dc2626] mb-2" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink">Allergy Guardrail</h2>
            <p className="text-sm font-semibold text-muted mt-1">
              Spots Indian terms like <em>mungfali</em>, <em>maida</em> & <em>whey</em> — always loud and clear.
            </p>
          </div>
          <div className="tactile-card p-4 bg-[#fffbeb]">
            <Camera className="w-7 h-7 text-[#b45309] mb-2" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink">Missing? Snap It!</h2>
            <p className="text-sm font-semibold text-muted mt-1">
              Never guesses nutrition facts. Snap the back label for an honest AI read you verify.
            </p>
          </div>
          <div className="tactile-card p-4 bg-[#eff6ff]">
            <CheckCircle2 className="w-7 h-7 text-[#1d4ed8] mb-2" aria-hidden="true" />
            <h2 className="text-lg font-bold text-ink">Fun Visual Stories</h2>
            <p className="text-sm font-semibold text-muted mt-1">
              Turns confusing grams into teaspoons of sugar, salt % meters & easy snack swaps.
            </p>
          </div>
        </section>

        <DisclaimerBanner />

        <footer className="text-center text-xs font-bold text-muted flex flex-wrap justify-center gap-4 pt-2">
          <Link href="/privacy" className="underline underline-offset-4 hover:text-ink">
            Privacy Policy (DPDP)
          </Link>
          <Link href="/terms" className="underline underline-offset-4 hover:text-ink">
            Terms & Medical Disclaimer
          </Link>
          <Link href="/pricing" className="underline underline-offset-4 hover:text-ink">
            Pricing
          </Link>
        </footer>
      </main>
    </div>
  );
}
