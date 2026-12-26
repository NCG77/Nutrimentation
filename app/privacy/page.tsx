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
              We store your email/display name (for login), your chosen food profiles (goals,
              allergies, optional short notes), and active device session labels (so you can sign
              out other devices). Your scan history stays <strong>only on your device</strong> in
              local browser storage and automatically deletes after 30 days to keep storage fast
              and minimal.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">2. Smart story & label photo processing (Explicit Consent)</h2>
            <p>
              When you opt in to personalized snack stories, we send <strong>only</strong> product
              label data and your selected dietary goals/notes — <strong>never</strong> your email,
              name, or account ID — to encrypted cloud processing partners strictly bound to
              data-minimized label analysis. You can turn this consent off anytime inside your
              Profile page.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">3. Use Your Own Key privacy</h2>
            <p>
              If you add your own key inside Profile, it stays stored only in your browser and is
              forwarded solely over HTTPS to run your requested scan. We never save raw keys in our
              database or write them to server logs.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">4. Your DPDP Rights</h2>
            <p>
              Inside your Profile page, you can <strong>export all your data as JSON</strong>,
              <strong> sign out other devices</strong>, or{" "}
              <strong>permanently delete your account</strong>, profiles, sessions, and scan
              history in one tap.
            </p>
          </section>
          <section className="space-y-2">
            <h2 className="text-xl font-bold">5. No selling health data</h2>
            <p>We never sell your dietary or allergy data to advertisers or food brands.</p>
          </section>
          <Link href="/" className="btn-tactile btn-white inline-flex text-sm mt-2">
            Back to Home
          </Link>
        </article>
      </main>
    </div>
  );
}
