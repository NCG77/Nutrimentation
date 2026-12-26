"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ShieldAlert, Sparkles } from "lucide-react";
import { ALLERGENS, AVATAR_EMOJIS, DIET_GOALS } from "@/app/lib/constants";
import { saveOnboardingDraft } from "@/app/lib/onboardingDraft";
import { SAMPLE_SNACK } from "@/app/lib/sampleProduct";
import { scoreProduct } from "@/app/lib/scoring";
import { AllergenId, DietGoalId } from "@/app/lib/types";
import { BrandHeader } from "@/app/components/ui/BrandHeader";
import { MascotBadge } from "@/app/components/ui/MascotBadge";
import { AllergenStopBanner, DisclaimerBanner, VerdictPill } from "@/app/components/ui/Guardrails";
import { StoryMeters } from "@/app/components/ui/StoryMeters";

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);

  const [acknowledgedDisclaimer, setAcknowledgedDisclaimer] = useState(false);
  const [aiProcessingConsent, setAiProcessingConsent] = useState(true);
  const [profileType, setProfileType] = useState<"adult" | "kid">("kid");
  const [profileName, setProfileName] = useState("");
  const [avatarEmoji, setAvatarEmoji] = useState("🦁");
  const [dietTypes, setDietTypes] = useState<DietGoalId[]>(["kid-safe"]);
  const [allergens, setAllergens] = useState<AllergenId[]>([]);
  const [customConcerns, setCustomConcerns] = useState("");
  const [error, setError] = useState("");

  const toggleDiet = (id: DietGoalId) => {
    setDietTypes((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAllergen = (id: AllergenId) => {
    setAllergens((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const sampleScore = useMemo(
    () =>
      scoreProduct(SAMPLE_SNACK, {
        type: profileType,
        dietTypes,
        allergens,
        customConcerns,
      }),
    [profileType, dietTypes, allergens, customConcerns]
  );

  const goNext = () => {
    setError("");
    if (step === 1 && !acknowledgedDisclaimer) {
      setError("Please tick the educational safety box to continue.");
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const finishOnboarding = (target: "/signup" | "/login") => {
    saveOnboardingDraft({
      acknowledgedDisclaimer,
      aiProcessingConsent,
      profileType,
      profileName: profileName.trim() || (profileType === "kid" ? "Kiddo" : "Me"),
      avatarEmoji,
      dietTypes,
      allergens,
      customConcerns: customConcerns.trim().slice(0, 300),
      completedAt: new Date().toISOString(),
    });
    router.push(target);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <BrandHeader
        rightSlot={
          <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-[#fbbf24] border-2 border-ink text-ink">
            Step {step} of 4
          </span>
        }
      />

      <main id="main-content" className="flex-1 w-full max-w-2xl mx-auto px-4 pt-3 pb-12">
        {/* Progress bar */}
        <div
          className="w-full h-4 rounded-full bg-white border-[2.5px] border-ink overflow-hidden mb-5"
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={4}
          aria-label={`Onboarding step ${step} of 4`}
        >
          <div
            className="h-full bg-[#059669] transition-all duration-300"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>

        <div className="tactile-card bg-white p-5 sm:p-7 animate-pop-in space-y-5">
          {error && (
            <div role="alert" className="rounded-2xl border-2 border-[#dc2626] bg-[#fef2f2] px-4 py-3 text-sm font-bold text-[#7f1d1d]">
              {error}
            </div>
          )}

          {/* STEP 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <MascotBadge mood="happy" size={72} decorative />
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-ink leading-tight">
                    Hi! I’m NutriBuddy
                  </h1>
                  <p className="text-sm font-semibold text-muted mt-0.5">
                    Let’s set up your snack shield in 30 seconds — then sign up free to scan!
                  </p>
                </div>
              </div>

              <DisclaimerBanner />

              <div className="space-y-3">
                <label className="flex items-start gap-3 p-4 rounded-2xl border-[2.5px] border-ink bg-[#fffdf7] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={acknowledgedDisclaimer}
                    onChange={(e) => setAcknowledgedDisclaimer(e.target.checked)}
                    className="w-5 h-5 mt-0.5 accent-[#059669] shrink-0"
                    required
                  />
                  <span className="text-sm font-bold text-ink leading-snug">
                    I understand Nutrimentation offers educational wellness information (not medical
                    advice) and I’ll double-check physical packs for severe allergies. *
                  </span>
                </label>

                <label className="flex items-start gap-3 p-4 rounded-2xl border-2 border-[#d4d0c5] bg-[#f5f2e8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aiProcessingConsent}
                    onChange={(e) => setAiProcessingConsent(e.target.checked)}
                    className="w-5 h-5 mt-0.5 accent-[#059669] shrink-0"
                  />
                  <span className="text-sm font-semibold text-ink leading-snug">
                    <strong>Optional AI Story Consent (DPDP Act):</strong> Allow sending my chosen
                    dietary goals (never my name or email) to AI providers to write snack stories.
                    You can turn this off anytime in Profile.
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-ink">
                  Who are we scanning for first?
                </h1>
                <p className="text-sm font-semibold text-muted mt-1">
                  You can add up to 5 family profiles later!
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setProfileType("kid");
                    if (!dietTypes.includes("kid-safe")) setDietTypes((d) => [...d, "kid-safe"]);
                  }}
                  aria-pressed={profileType === "kid"}
                  className={`btn-tactile flex-col py-5 ${
                    profileType === "kid" ? "btn-mango" : "btn-white"
                  }`}
                >
                  <span className="text-3xl" aria-hidden="true">🧒</span>
                  <span>My Kid / Child</span>
                  <span className="text-[11px] font-bold opacity-80">Stricter sugar & salt</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileType("adult");
                    setDietTypes((d) => d.filter((id) => id !== "kid-safe"));
                  }}
                  aria-pressed={profileType === "adult"}
                  className={`btn-tactile flex-col py-5 ${
                    profileType === "adult" ? "btn-mango" : "btn-white"
                  }`}
                >
                  <span className="text-3xl" aria-hidden="true">🧑</span>
                  <span>Myself / Adult</span>
                  <span className="text-[11px] font-bold opacity-80">Health & diet goals</span>
                </button>
              </div>

              <div>
                <label htmlFor="onb-name" className="block text-sm font-extrabold text-ink mb-1.5">
                  Nickname for this profile
                </label>
                <input
                  id="onb-name"
                  className="input-tactile"
                  maxLength={60}
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder={profileType === "kid" ? "e.g., Aarav, Riya, Junior" : "e.g., Priya, Mom, Me"}
                />
              </div>

              <div>
                <p className="text-sm font-extrabold text-ink mb-2">Pick a buddy avatar</p>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setAvatarEmoji(emoji)}
                      aria-label={`Choose ${emoji} avatar`}
                      aria-pressed={avatarEmoji === emoji}
                      className={`w-12 h-12 rounded-2xl border-2 text-2xl flex items-center justify-center cursor-pointer ${
                        avatarEmoji === emoji
                          ? "bg-[#ecfdf5] border-ink border-b-4"
                          : "bg-white border-[#d4d0c5]"
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-ink">
                  Pick your goals & allergies
                </h1>
                <p className="text-sm font-semibold text-muted mt-1">
                  Tap everything that matters — NutriBuddy checks these on every single scan.
                </p>
              </div>

              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#047857] mb-2">
                  Food Goals
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {DIET_GOALS.map((goal) => {
                    const active = dietTypes.includes(goal.id);
                    return (
                      <button
                        key={goal.id}
                        type="button"
                        onClick={() => toggleDiet(goal.id)}
                        aria-pressed={active}
                        className={`rounded-2xl border-2 p-3 text-left transition-colors cursor-pointer min-h-[68px] ${
                          active
                            ? "bg-[#ecfdf5] border-ink border-b-4 text-ink"
                            : "bg-white border-[#d4d0c5] text-ink hover:bg-[#f5f2e8]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xl" aria-hidden="true">{goal.emoji}</span>
                          {active && <Check className="w-4 h-4 text-[#047857]" aria-hidden="true" />}
                        </div>
                        <span className="block text-xs font-extrabold mt-1 leading-tight">
                          {goal.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wide text-[#991b1b] mb-2 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  Allergies (Hard STOP Alert — Always Free)
                </h2>
                <div className="flex flex-wrap gap-2">
                  {ALLERGENS.map((a) => {
                    const active = allergens.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => toggleAllergen(a.id)}
                        aria-pressed={active}
                        className={`min-h-[46px] px-3.5 rounded-2xl border-2 text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                          active
                            ? "bg-[#dc2626] text-white border-ink border-b-4"
                            : "bg-white text-ink border-[#d4d0c5] hover:bg-[#fef2f2]"
                        }`}
                      >
                        <span aria-hidden="true">{a.emoji}</span>
                        <span>{a.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4 */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#f5f3ff] border-2 border-ink text-xs font-extrabold text-[#7c3aed]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Sneak Peek
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-ink mt-1.5">
                  Your detector is ready!
                </h1>
                <p className="text-sm font-semibold text-muted mt-0.5">
                  Here is how NutriBuddy scores a sample cream biscuit for{" "}
                  <strong>
                    {avatarEmoji} {profileName.trim() || (profileType === "kid" ? "Kiddo" : "Me")}
                  </strong>
                  :
                </p>
              </div>

              <AllergenStopBanner matches={sampleScore.allergenMatches} />

              <div className="rounded-2xl border-[2.5px] border-ink bg-[#fffdf7] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <VerdictPill tag={sampleScore.tag} label={sampleScore.verdictLabel} />
                    <h2 className="text-lg font-bold text-ink mt-1">{SAMPLE_SNACK.name}</h2>
                  </div>
                  <div className="w-16 h-16 rounded-2xl bg-[#dc2626] text-white border-2 border-ink flex flex-col items-center justify-center shrink-0">
                    <span className="font-display text-2xl font-bold leading-none">
                      {sampleScore.score}
                    </span>
                    <span className="text-[10px] font-extrabold">/100</span>
                  </div>
                </div>
                <p className="text-xs font-bold text-muted">{sampleScore.simpleSummary}</p>
                <StoryMeters
                  nutriments={SAMPLE_SNACK.nutriments}
                  isKid={profileType === "kid" || dietTypes.includes("kid-safe")}
                />
              </div>

              <div>
                <label htmlFor="onb-notes" className="block text-xs font-extrabold text-ink mb-1">
                  Optional extra note (max 300 chars — e.g. sensitive stomach, gestational diabetes)
                </label>
                <textarea
                  id="onb-notes"
                  rows={2}
                  maxLength={300}
                  className="input-tactile min-h-[72px]"
                  value={customConcerns}
                  onChange={(e) => setCustomConcerns(e.target.value)}
                  placeholder="Optional..."
                />
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => finishOnboarding("/signup")}
                  className="btn-tactile btn-emerald w-full text-lg"
                >
                  Sign Up Free to Scan
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => finishOnboarding("/login")}
                  className="btn-tactile btn-white w-full text-sm"
                >
                  Have an account? Log In
                </button>
              </div>
            </div>
          )}

          {/* Footer Navigation (Steps 1–3) */}
          {step < 4 && (
            <div className="flex items-center justify-between gap-3 pt-2 border-t-2 border-[#e4e4e7]">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(1, s - 1))}
                  className="btn-tactile btn-white text-sm px-4"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  Back
                </button>
              ) : (
                <Link
                  href="/"
                  className="min-h-[44px] inline-flex items-center px-3 text-sm font-bold text-muted underline underline-offset-4"
                >
                  Home
                </Link>
              )}
              <button
                type="button"
                onClick={goNext}
                className="btn-tactile btn-emerald px-6"
              >
                Next
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
