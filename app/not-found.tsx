import Link from "next/link";
import { BrandHeader } from "./components/ui/BrandHeader";
import { MascotBadge } from "./components/ui/MascotBadge";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader />
      <main id="main-content" className="flex-1 flex items-center justify-center px-4 pb-16">
        <div className="tactile-card bg-white p-8 max-w-md w-full text-center space-y-4">
          <div className="flex justify-center">
            <MascotBadge mood="thinking" size={88} decorative />
          </div>
          <h1 className="text-3xl font-bold text-ink">Oops! Page not found</h1>
          <p className="text-sm font-semibold text-muted">
            NutriBuddy looked behind every shelf and couldn’t find that page.
          </p>
          <Link href="/" className="btn-tactile btn-emerald inline-flex">
            Back to Home
          </Link>
        </div>
      </main>
    </div>
  );
}
