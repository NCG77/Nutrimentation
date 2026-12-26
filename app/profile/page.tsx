"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, LogOut, Plus, Trash2, Check, ShieldAlert } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { ALLERGENS, AVATAR_EMOJIS, DIET_GOALS } from "@/app/lib/constants";
import { PLANS, resolveActivePlan } from "@/app/lib/entitlements";
import { apiFetch } from "@/app/lib/apiClient";
import { saveUserProfile, updateAiConsent } from "@/app/lib/userDb";
import { AllergenId, DietGoalId, UserProfile } from "@/app/lib/types";
import { BrandHeader } from "@/app/components/ui/BrandHeader";
import { BottomNav } from "@/app/components/ui/BottomNav";
import { ModalDialog } from "@/app/components/ui/ModalDialog";

export default function ProfilePage() {
  const { user, account, profiles, activeProfile, loading, logout, refreshAccount, switchProfile } =
    useAuth();
  const router = useRouter();

  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) return null;

  const activePlanId = resolveActivePlan(account?.plan, account?.planExpiresAt);
  const plan = PLANS[activePlanId];
  const canAddMore = profiles.length < plan.maxProfiles;

  const openNewProfile = () => {
    setEditing({
      id: `prof_${Date.now()}`,
      name: "",
      avatarEmoji: "🐼",
      type: "kid",
      dietTypes: ["kid-safe"],
      allergens: [],
      customConcerns: "",
      readingLevel: "simple",
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    await saveUserProfile(user.uid, {
      ...editing,
      name: editing.name.trim(),
      customConcerns: editing.customConcerns.trim().slice(0, 300),
    });
    setEditing(null);
    setStatusMsg("Profile saved!");
    await refreshAccount();
    setTimeout(() => setStatusMsg(""), 2500);
  };

  const handleToggleConsent = async () => {
    const next = !(account?.consent?.aiProcessing ?? false);
    await updateAiConsent(user.uid, next);
    await refreshAccount();
    setStatusMsg(next ? "AI snack stories enabled." : "AI processing turned off (rule checks stay on).");
    setTimeout(() => setStatusMsg(""), 3000);
  };

  const handleExport = async () => {
    try {
      const data = await apiFetch<Record<string, unknown>>("/api/account/export", {
        method: "POST",
      });
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "nutrimentation-my-data.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setStatusMsg("Could not export data right now. Try again shortly.");
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await apiFetch("/api/account/delete", { method: "POST" });
      await logout();
      router.replace("/");
    } catch {
      setStatusMsg("Could not delete account right now.");
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col pb-24">
      <BrandHeader />
      <main id="main-content" className="flex-1 w-full max-w-2xl mx-auto px-4 pt-2 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-3xl font-bold text-ink">Profiles & Safety</h1>
          <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-[#fbbf24] border-2 border-ink text-[#18181b]">
            {plan.name}
          </span>
        </div>

        {statusMsg && (
          <div role="status" className="rounded-2xl border-2 border-[#059669] bg-[#ecfdf5] px-4 py-2.5 text-sm font-bold text-[#065f46]">
            {statusMsg}
          </div>
        )}

        {/* Family Profiles */}
        <section className="tactile-card bg-white p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-ink">
              Family Profiles ({profiles.length}/{plan.maxProfiles})
            </h2>
            {canAddMore ? (
              <button
                type="button"
                onClick={openNewProfile}
                className="btn-tactile btn-emerald text-xs !min-h-[40px] px-3"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add Profile
              </button>
            ) : (
              <Link href="/pricing" className="text-xs font-extrabold text-[#2563eb] underline">
                Upgrade for 5 profiles
              </Link>
            )}
          </div>

          <ul className="space-y-2.5" role="list">
            {profiles.map((p) => {
              const isActive = p.id === activeProfile?.id;
              return (
                <li
                  key={p.id}
                  className={`rounded-2xl border-2 p-3.5 flex items-center justify-between gap-3 ${
                    isActive ? "bg-[#ecfdf5] border-ink border-b-4" : "bg-[#fffdf7] border-[#d4d0c5]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => switchProfile(p.id)}
                    className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <span className="text-3xl" aria-hidden="true">{p.avatarEmoji}</span>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-ink truncate">
                        {p.name} {isActive && <span className="text-xs text-[#047857]">(Active)</span>}
                      </p>
                      <p className="text-xs font-semibold text-muted truncate">
                        {p.dietTypes.length} goals • {p.allergens.length} allergy shields
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...p })}
                    className="btn-tactile btn-white text-xs !min-h-[40px] px-3"
                  >
                    Edit
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* DPDP Privacy & Consent Controls */}
        <section className="tactile-card bg-white p-5 space-y-3">
          <h2 className="text-lg font-bold text-ink">Privacy & DPDP Rights</h2>
          <p className="text-xs font-semibold text-muted">{user.email}</p>

          <label className="flex items-start justify-between gap-3 p-3.5 rounded-2xl border-2 border-[#d4d0c5] bg-[#f5f2e8] cursor-pointer">
            <span className="text-sm font-bold text-ink">
              Allow AI Snack Stories (sends goals only, never name/email)
            </span>
            <input
              type="checkbox"
              checked={account?.consent?.aiProcessing ?? false}
              onChange={handleToggleConsent}
              className="w-5 h-5 accent-[#059669] mt-0.5 shrink-0"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button type="button" onClick={handleExport} className="btn-tactile btn-white text-sm">
              <Download className="w-4 h-4" aria-hidden="true" />
              Export My Data (JSON)
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                router.replace("/");
              }}
              className="btn-tactile btn-white text-sm"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Log Out
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDeleteConfirmOpen(true)}
            className="w-full text-xs font-extrabold text-[#dc2626] underline underline-offset-4 py-2 inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Permanently Delete My Account & Data
          </button>
        </section>
      </main>

      {/* Edit Profile Modal */}
      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Food Profile"
        titleId="edit-profile-title"
      >
        {editing && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label htmlFor="prof-name" className="block text-xs font-extrabold mb-1">
                Name *
              </label>
              <input
                id="prof-name"
                className="input-tactile"
                maxLength={60}
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                required
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {AVATAR_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setEditing({ ...editing, avatarEmoji: emoji })}
                  className={`w-10 h-10 rounded-xl border-2 text-xl cursor-pointer ${
                    editing.avatarEmoji === emoji ? "bg-[#ecfdf5] border-ink" : "bg-white border-[#d4d0c5]"
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div>
              <p className="text-xs font-extrabold mb-1.5">Food Goals</p>
              <div className="flex flex-wrap gap-1.5">
                {DIET_GOALS.map((g) => {
                  const active = editing.dietTypes.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          dietTypes: active
                            ? editing.dietTypes.filter((x) => x !== g.id)
                            : [...editing.dietTypes, g.id as DietGoalId],
                        })
                      }
                      aria-pressed={active}
                      className={`px-2.5 py-1.5 rounded-xl border-2 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                        active ? "bg-[#ecfdf5] border-ink" : "bg-white border-[#d4d0c5]"
                      }`}
                    >
                      {active && <Check className="w-3 h-3 text-[#047857]" aria-hidden="true" />}
                      {g.emoji} {g.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold text-[#991b1b] mb-1.5 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                Allergies
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ALLERGENS.map((a) => {
                  const active = editing.allergens.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          allergens: active
                            ? editing.allergens.filter((x) => x !== a.id)
                            : [...editing.allergens, a.id as AllergenId],
                        })
                      }
                      aria-pressed={active}
                      className={`px-2.5 py-1.5 rounded-xl border-2 text-xs font-extrabold cursor-pointer ${
                        active ? "bg-[#dc2626] text-white border-ink" : "bg-white border-[#d4d0c5]"
                      }`}
                    >
                      {a.emoji} {a.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="prof-notes" className="block text-xs font-extrabold mb-1">
                Custom Notes (max 300 chars)
              </label>
              <textarea
                id="prof-notes"
                rows={2}
                maxLength={300}
                className="input-tactile min-h-[68px]"
                value={editing.customConcerns}
                onChange={(e) => setEditing({ ...editing, customConcerns: e.target.value })}
              />
            </div>

            <button type="submit" className="btn-tactile btn-emerald w-full">
              Save Profile
            </button>
          </form>
        )}
      </ModalDialog>

      {/* Delete Account Modal */}
      <ModalDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete Account?"
        titleId="delete-acc-title"
      >
        <div className="space-y-4">
          <p className="text-sm font-bold text-ink">
            This permanently erases your account, saved family profiles, and scan history under
            DPDP right-to-erasure. This cannot be undone.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteAccount}
              className="btn-tactile btn-berry w-full"
            >
              {deleting ? "Deleting…" : "Yes, Delete Everything"}
            </button>
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(false)}
              className="btn-tactile btn-white w-full text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      </ModalDialog>

      <BottomNav />
    </div>
  );
}
