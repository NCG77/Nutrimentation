import Link from "next/link";
import { BrandHeader } from "@/app/components/ui/BrandHeader";
import { MascotBadge } from "@/app/components/ui/MascotBadge";

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader />
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 pb-16">
        <div className="tactile-card bg-white p-7 max-w-md w-full text-center space-y-4">
          <div className="flex justify-center">
            <MascotBadge mood="thinking" size={80} decorative />
          </div>
          <h1 className="text-2xl font-bold text-ink">You’re offline right now</h1>
          <p className="text-sm font-semibold text-muted">
            No worries! Check your connection and try scanning again when you’re back online.
          </p>
          <Link href="/scan" className="btn-tactile btn-emerald inline-flex">
            Retry Scanner
          </Link>
        </div>
      </main>
    </div>
  );
}
