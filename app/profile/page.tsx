"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  LogOut,
  Plus,
  Trash2,
  Check,
  ShieldAlert,
  KeyRound,
  Smartphone,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { ALLERGENS, AVATAR_EMOJIS, DIET_GOALS } from "@/app/lib/constants";
import { evaluateQuotaDecision, PLANS, resolveActivePlan } from "@/app/lib/entitlements";
import { apiFetch } from "@/app/lib/apiClient";
import { clearByokConfig, loadByokConfig, saveByokConfig } from "@/app/lib/byokStorage";
import { clearLocalScanHistory, loadLocalScanHistory } from "@/app/lib/localHistory";
import { clearLocalProductCache } from "@/app/lib/localProductCache";
import { saveUserProfile, updateAiConsent } from "@/app/lib/userDb";
import {
  AllergenId,
  ByokKeyType,
  DietGoalId,
  SessionRecord,
  UserProfile,
} from "@/app/lib/types";
import { BrandHeader } from "@/app/components/ui/BrandHeader";
import { BottomNav } from "@/app/components/ui/BottomNav";
import { ModalDialog } from "@/app/components/ui/ModalDialog";

export default function ProfilePage() {
  const {
    user,
    account,
    profiles,
    activeProfile,
    loading,
    currentSessionId,
    logout,
    refreshAccount,
    switchProfile,
    listSessions,
    revokeOtherSessions,
  } = useAuth();
  const router = useRouter();

  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Active Sessions state
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [revoking, setRevoking] = useState(false);

  // BYOK state (browser-only storage; never stored in Firestore)
  const [byokOpen, setByokOpen] = useState(false);
  const [byokKey, setByokKey] = useState(() => loadByokConfig()?.key || "");
  const [byokKind, setByokKind] = useState<ByokKeyType>(() => loadByokConfig()?.kind || "text");
  const [byokSaveMode, setByokSaveMode] = useState<"device" | "session">(
    () => loadByokConfig()?.saveMode || "device"
  );
  const [byokFeedback, setByokFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [testingKey, setTestingKey] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user || !sessionsOpen) return;
    listSessions().then(setSessions).catch(() => {});
  }, [user, sessionsOpen, listSessions]);

  if (loading || !user) return null;

  const activePlanId = resolveActivePlan(account?.plan, account?.planExpiresAt);
  const plan = PLANS[activePlanId];
  const byokQuota = evaluateQuotaDecision(activePlanId, account?.usage, "byok");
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
    setStatusMsg(
      next
        ? "Smart snack stories enabled."
        : "Smart story processing turned off (instant rule checks stay on)."
    );
    setTimeout(() => setStatusMsg(""), 3000);
  };

  const handleTestKey = async () => {
    if (!byokKey.trim()) {
      setByokFeedback({ ok: false, text: "Paste a key first to test it." });
      return;
    }
    setTestingKey(true);
    setByokFeedback(null);
    try {
      const res = await apiFetch<{ success: boolean; valid: boolean; message: string }>(
        "/api/byok/verify",
        {
          method: "POST",
          headers: {
            "X-User-Key": byokKey.trim(),
            "X-User-Key-Type": byokKind,
          },
        }
      );
      setByokFeedback({ ok: Boolean(res.valid), text: res.message });
    } catch (err) {
      setByokFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Could not verify that key.",
      });
    } finally {
      setTestingKey(false);
    }
  };

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!byokKey.trim()) {
      setByokFeedback({ ok: false, text: "Enter a key before saving." });
      return;
    }
    saveByokConfig({ key: byokKey.trim(), kind: byokKind, saveMode: byokSaveMode });
    setByokFeedback({
      ok: true,
      text: `Saved on this ${byokSaveMode === "device" ? "device" : "browser session"} only. Never stored on our servers!`,
    });
  };

  const handleForgetKey = () => {
    clearByokConfig();
    setByokKey("");
    setByokFeedback({ ok: true, text: "Key cleared from this browser." });
  };

  const handleRevokeOthers = async () => {
    setRevoking(true);
    try {
      await revokeOtherSessions();
      const updated = await listSessions();
      setSessions(updated);
      setStatusMsg("All other devices were signed out.");
      setTimeout(() => setStatusMsg(""), 3000);
    } catch {
      setStatusMsg("Could not sign out other devices right now.");
    } finally {
      setRevoking(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await apiFetch<Record<string, unknown>>("/api/account/export", {
        method: "POST",
      });
      const localScans = loadLocalScanHistory(user.uid);
      const exportPayload = {
        ...data,
        localScans,
      };
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: "application/json" });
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
      clearLocalScanHistory(user.uid);
      clearLocalProductCache();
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
          <div role="status" className="rounded-2xl border-2 border-[#059669] bg-[#ecfdf5] px-4 py-2.5 text-sm font-bold text-[#065f46] animate-pop-in">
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
                className="btn-tactile btn-emerald text-xs !min-h-[44px] px-3"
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
                    className="btn-tactile btn-white text-xs !min-h-[44px] px-3"
                  >
                    Edit
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Use Your Own Key (BYOK — 100 Free/mo) */}
        <section className="tactile-card bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setByokOpen((v) => !v)}
            aria-expanded={byokOpen}
            className="w-full px-5 py-4 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#f5f2e8]"
          >
            <div className="flex items-center gap-2.5">
              <KeyRound className="w-5 h-5 text-[#2563eb]" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-bold text-ink leading-tight">
                  Use Your Own Key
                </h2>
                <p className="text-xs font-semibold text-muted">
                  {byokQuota.used} / {byokQuota.limit} free own-key scans used this month
                </p>
              </div>
            </div>
            {byokOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>

          {byokOpen && (
            <form onSubmit={handleSaveKey} className="px-5 pb-5 pt-3 border-t-2 border-[#e4e4e7] space-y-3 animate-pop-in">
              <p className="text-xs font-semibold text-muted leading-relaxed">
                Stored <strong>only in this browser</strong> (never saved in our database). Up to{" "}
                <strong>100 free scans/month</strong> on Free; upgrade to Care+ (₹49/mo) after that.
              </p>

              {byokFeedback && (
                <div
                  role="status"
                  className={`rounded-xl border-2 px-3 py-2 text-xs font-bold ${
                    byokFeedback.ok
                      ? "bg-[#ecfdf5] border-[#059669] text-[#065f46]"
                      : "bg-[#fef2f2] border-[#dc2626] text-[#7f1d1d]"
                  }`}
                >
                  {byokFeedback.text}
                </div>
              )}

              <div>
                <label htmlFor="byok-kind" className="block text-xs font-extrabold mb-1">
                  Key Type
                </label>
                <select
                  id="byok-kind"
                  className="input-tactile"
                  value={byokKind}
                  onChange={(e) => setByokKind(e.target.value as ByokKeyType)}
                >
                  <option value="text">Fast Text Key (gsk_…)</option>
                  <option value="vision">Label Photo Key (AIza…)</option>
                  <option value="universal">Universal Text + Photo Key (sk-…)</option>
                </select>
              </div>

              <div>
                <label htmlFor="byok-secret" className="block text-xs font-extrabold mb-1">
                  Personal API Key
                </label>
                <input
                  id="byok-secret"
                  type="password"
                  autoComplete="off"
                  className="input-tactile"
                  value={byokKey}
                  onChange={(e) => setByokKey(e.target.value)}
                  placeholder="Paste your key here"
                />
              </div>

              <div className="flex flex-wrap gap-3 text-xs font-bold text-ink">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="byokSaveMode"
                    checked={byokSaveMode === "device"}
                    onChange={() => setByokSaveMode("device")}
                    className="accent-[#059669]"
                  />
                  Remember on this device
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="byokSaveMode"
                    checked={byokSaveMode === "session"}
                    onChange={() => setByokSaveMode("session")}
                    className="accent-[#059669]"
                  />
                  This tab session only
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="submit" className="btn-tactile btn-emerald text-sm !min-h-[44px]">
                  Save Key
                </button>
                <button
                  type="button"
                  disabled={testingKey}
                  onClick={handleTestKey}
                  className="btn-tactile btn-sky text-sm !min-h-[44px]"
                >
                  {testingKey ? "Testing…" : "Test Key"}
                </button>
                <button
                  type="button"
                  onClick={handleForgetKey}
                  className="btn-tactile btn-white text-sm !min-h-[44px]"
                >
                  Forget
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Active Devices & Sessions */}
        <section className="tactile-card bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setSessionsOpen((v) => !v)}
            aria-expanded={sessionsOpen}
            className="w-full px-5 py-4 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#f5f2e8]"
          >
            <div className="flex items-center gap-2.5">
              <Smartphone className="w-5 h-5 text-[#047857]" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-bold text-ink leading-tight">
                  Active Devices & Sessions
                </h2>
                <p className="text-xs font-semibold text-muted">
                  Review and sign out other browsers anytime
                </p>
              </div>
            </div>
            {sessionsOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>

          {sessionsOpen && (
            <div className="px-5 pb-5 pt-3 border-t-2 border-[#e4e4e7] space-y-3 animate-pop-in">
              {sessions.length === 0 ? (
                <p className="text-xs font-semibold text-muted">
                  Only this browser session is active right now.
                </p>
              ) : (
                <ul className="space-y-2" role="list">
                  {sessions.map((s) => (
                    <li
                      key={s.id}
                      className="rounded-xl border-2 border-[#d4d0c5] bg-[#fffdf7] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold"
                    >
                      <div>
                        <p className="text-ink">
                          {s.label}{" "}
                          {s.id === currentSessionId && (
                            <span className="text-[#047857]">(This device)</span>
                          )}
                        </p>
                        <p className="text-muted font-semibold">
                          Last active: {new Date(s.lastSeenAt).toLocaleDateString()}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full border border-ink text-[10px] uppercase ${
                          s.revoked ? "bg-[#fef2f2] text-[#991b1b]" : "bg-[#ecfdf5] text-[#065f46]"
                        }`}
                      >
                        {s.revoked ? "Signed out" : "Active"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                disabled={revoking}
                onClick={handleRevokeOthers}
                className="btn-tactile btn-white text-sm w-full !min-h-[44px]"
              >
                {revoking ? "Signing out others…" : "Sign Out All Other Devices"}
              </button>
            </div>
          )}
        </section>

        {/* DPDP Privacy & Consent Controls */}
        <section className="tactile-card bg-white p-5 space-y-3">
          <h2 className="text-lg font-bold text-ink">Privacy & DPDP Rights</h2>
          <p className="text-xs font-semibold text-muted">{user.email}</p>

          <label className="flex items-start justify-between gap-3 p-3.5 rounded-2xl border-2 border-[#d4d0c5] bg-[#f5f2e8] cursor-pointer">
            <span className="text-sm font-bold text-ink">
              Allow Smart Snack Stories (sends goals only, never name/email)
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
            className="w-full min-h-[44px] text-xs font-extrabold text-[#dc2626] underline underline-offset-4 py-2 inline-flex items-center justify-center gap-1 cursor-pointer"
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
            This permanently erases your account, saved family profiles, active sessions, and scan
            history under DPDP right-to-erasure. This cannot be undone.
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
