import Link from "next/link";
import { BrandHeader } from "@/app/components/ui/BrandHeader";

export const metadata = {
  title: "Terms & Medical Disclaimer",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader />
      <main id="main-content" className="flex-1 w-full max-w-2xl mx-auto px-4 pt-4 pb-16 space-y-4">
        <article className="tactile-card bg-white p-6 space-y-4 text-sm font-semibold text-ink leading-relaxed">
          <h1 className="text-3xl font-bold">Terms & Medical Disclaimer</h1>
          <section className="rounded-2xl bg-[#fffbeb] border-2 border-[#d97706] p-4">
            <h2 className="text-lg font-bold text-[#92400e]">Not Medical Advice</h2>
            <p className="text-[#78350f] mt-1">
              Nutrimentation provides educational food-label summaries and wellness guidance only.
              It is not a medical device, diagnosis, or substitute for a qualified doctor or
              registered dietitian.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">Verify Physical Labels</h2>
            <p>
              Packaged food recipes change frequently, and crowd-sourced databases (Open Food Facts)
              or OCR label reads can contain mistakes. Always verify ingredients and allergen
              declarations directly on the physical packet before eating.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">Subscriptions & Refunds</h2>
            <p>
              Core barcode scanning and allergen STOP alerts stay free. Optional Care+ (₹49/mo),
              Family Shield (₹99/mo), and ₹29 OCR snap packs are billed in INR via Razorpay. OCR
              credit packs never expire.
            </p>
          </section>
          <Link href="/" className="btn-tactile btn-white inline-flex text-sm mt-2">
            Back to Home
          </Link>
        </article>
      </main>
    </div>
  );
}
