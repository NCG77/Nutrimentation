import Link from "next/link";
import { BrandHeader } from "@/app/components/ui/BrandHeader";

export const metadata = {
  title: "Privacy Policy (DPDP Act)",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader />
      <main id="main-content" className="flex-1 w-full max-w-2xl mx-auto px-4 pt-4 pb-16 space-y-4">
        <article className="tactile-card bg-white p-6 space-y-4 text-sm font-semibold text-ink leading-relaxed">
          <h1 className="text-3xl font-bold">Privacy Policy</h1>
          <p className="text-xs font-extrabold text-muted">
            Policy Version: 2026-12-v1 • Aligned with India’s DPDP Act 2023 & Rules 2025
          </p>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">1. What we collect</h2>
            <p>
              We store your email/display name (via Firebase Authentication), your chosen food
              profiles (goals, allergies, optional short notes), and your saved scan history.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">2. How AI processing works (Explicit Consent)</h2>
            <p>
              When you opt in to AI snack stories, we send <strong>only</strong> product label data
              and your selected dietary goals/notes — <strong>never</strong> your email, name, or
              account ID — to Groq or Google Gemini to generate explanations or read back-label
              photos. You can toggle AI consent off anytime inside your Profile page.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">3. Your DPDP Rights</h2>
            <p>
              Inside your Profile page, you can <strong>export all your data as JSON</strong> or
              <strong> permanently delete your account</strong>, profiles, and scan history in one
              tap.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">4. No selling health data</h2>
            <p>
              We never sell your dietary or allergy data to advertisers or food brands.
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
