"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/context/AuthContext";
import { getAuthErrorMessage } from "@/app/lib/errorHandler";
import { loadOnboardingDraft } from "@/app/lib/onboardingDraft";
import { BrandHeader } from "@/app/components/ui/BrandHeader";
import { MascotBadge } from "@/app/components/ui/MascotBadge";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { signUp, signInWithGoogle } = useAuth();
  const router = useRouter();
  const hasDraft = typeof window !== "undefined" ? Boolean(loadOnboardingDraft()) : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match. Please try again.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    setLoading(true);
    try {
      await signUp(email, password, keepSignedIn);
      router.push("/scan");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError("");
    setLoading(true);
    try {
      await signInWithGoogle(keepSignedIn);
      router.push("/scan");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader />
      <main id="main-content" className="flex-1 w-full max-w-md mx-auto px-4 pt-6 pb-12">
        <section className="tactile-card bg-white p-6 sm:p-7 animate-pop-in space-y-5">
          <div className="text-center">
            <div className="flex justify-center mb-3">
              <MascotBadge mood="detective" size={76} className="animate-float-soft" decorative />
            </div>
            <h1 className="text-3xl font-bold text-ink">Save Your Food Shield</h1>
            <p className="text-sm font-semibold text-muted mt-1">
              {hasDraft
                ? "Your snack goals are saved! Create a free account to start scanning."
                : "Create a free account to personalize and scan packaged foods."}
            </p>
          </div>

          {error && (
            <div role="alert" className="rounded-2xl border-2 border-[#dc2626] bg-[#fef2f2] px-4 py-3 text-sm font-bold text-[#7f1d1d]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="signup-email" className="block text-sm font-extrabold mb-1">
                Email
              </label>
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                className="input-tactile"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-sm font-extrabold mb-1">
                Password
              </label>
              <span id="pwd-hint" className="block text-xs font-semibold text-muted mb-1">
                At least 6 characters
              </span>
              <input
                id="signup-password"
                type="password"
                autoComplete="new-password"
                aria-describedby="pwd-hint"
                className="input-tactile"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password"
                required
              />
            </div>

            <div>
              <label htmlFor="signup-confirm" className="block text-sm font-extrabold mb-1">
                Confirm Password
              </label>
              <input
                id="signup-confirm"
                type="password"
                autoComplete="new-password"
                className="input-tactile"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                required
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm font-bold text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={keepSignedIn}
                onChange={(e) => setKeepSignedIn(e.target.checked)}
                className="w-4 h-4 accent-[#059669]"
              />
              <span>Keep me signed in on this device</span>
            </label>

            <button type="submit" disabled={loading} className="btn-tactile btn-emerald w-full text-lg">
              {loading ? "Creating account…" : "Create Free Account"}
            </button>
          </form>

          <div className="flex items-center gap-3 text-xs font-extrabold uppercase text-muted">
            <span className="h-[2px] flex-1 bg-[#e4e4e7]" />
            <span>or</span>
            <span className="h-[2px] flex-1 bg-[#e4e4e7]" />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="btn-tactile btn-white w-full"
          >
            Continue with Google
          </button>

          <p className="text-center text-xs font-semibold text-muted">
            By continuing you agree to our{" "}
            <Link href="/terms" className="underline">Terms</Link> and{" "}
            <Link href="/privacy" className="underline">Privacy Policy</Link>.
          </p>

          <p className="text-center text-sm font-bold text-muted">
            Already have an account?{" "}
            <Link href="/login" className="text-[#047857] underline underline-offset-4">
              Log in
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
