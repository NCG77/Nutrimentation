"use client";

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { getClientDb } from "./firebase";
import { POLICY_VERSION } from "./constants";
import { currentMonthKey } from "./entitlements";
import {
  OnboardingDraft,
  ScanHistoryItem,
  UserAccount,
  UserProfile,
} from "./types";

function requireDb() {
  const db = getClientDb();
  if (!db) {
    throw new Error("Firestore is not configured in this environment.");
  }
  return db;
}

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === "string") return val;
  if (typeof val === "object" && val !== null && "toDate" in val && typeof (val as { toDate: () => Date }).toDate === "function") {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export async function ensureUserAccountAndFlushDraft(
  uid: string,
  email: string,
  displayName: string,
  draft: OnboardingDraft | null
): Promise<UserAccount> {
  const userRef = doc(requireDb(), "users", uid);
  const snap = await getDoc(userRef);
  const nowIso = new Date().toISOString();
  const monthKey = currentMonthKey();

  if (!snap.exists()) {
    const profileId = "primary";
    const profileRef = doc(requireDb(), "users", uid, "profiles", profileId);

    const consentDoc = {
      aiProcessing: draft ? draft.aiProcessingConsent : false,
      consentedAt: draft ? serverTimestamp() : null,
      policyVersion: POLICY_VERSION,
    };

    const newAccountDoc = {
      email: email || null,
      displayName: (displayName || draft?.profileName || "Food Detective").slice(0, 60),
      onboardingComplete: Boolean(draft),
      consent: consentDoc,
      activeProfileId: profileId,
      plan: "free" as const,
      planExpiresAt: null,
      razorpayCustomerId: null,
      usage: {
        monthKey,
        aiSummaries: 0,
        ocrScans: 0,
        extraOcrCredits: 0,
        byokScans: 0,
      },
      createdAt: serverTimestamp(),
    };

    await setDoc(userRef, newAccountDoc);

    const newProfileDoc = {
      name: (draft?.profileName?.trim() || displayName || "Me").slice(0, 60),
      avatarEmoji: (draft?.avatarEmoji || "🌟").slice(0, 16),
      type: draft?.profileType || "adult",
      dietTypes: (draft?.dietTypes || []).slice(0, 11),
      allergens: (draft?.allergens || []).slice(0, 8),
      customConcerns: (draft?.customConcerns || "").slice(0, 300),
      readingLevel: "simple" as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(profileRef, newProfileDoc);
    return {
      uid,
      email: email || "",
      displayName: newAccountDoc.displayName,
      onboardingComplete: newAccountDoc.onboardingComplete,
      consent: {
        aiProcessing: consentDoc.aiProcessing,
        consentedAt: draft ? nowIso : null,
        policyVersion: POLICY_VERSION,
      },
      activeProfileId: profileId,
      plan: "free",
      planExpiresAt: null,
      usage: newAccountDoc.usage,
    };
  }

  const data = snap.data();

  if (draft) {
    const targetProfileId = String(data.activeProfileId || "primary");
    const profileRef = doc(requireDb(), "users", uid, "profiles", targetProfileId);
    const existingProf = await getDoc(profileRef);
    const baseProf = {
      name: (draft.profileName?.trim() || data.displayName || "Me").slice(0, 60),
      avatarEmoji: (draft.avatarEmoji || "🌟").slice(0, 16),
      type: draft.profileType || "adult",
      dietTypes: (draft.dietTypes || []).slice(0, 11),
      allergens: (draft.allergens || []).slice(0, 8),
      customConcerns: (draft.customConcerns || "").slice(0, 300),
      readingLevel: "simple" as const,
      updatedAt: serverTimestamp(),
    };
    if (existingProf.exists()) {
      await updateDoc(profileRef, baseProf);
    } else {
      await setDoc(profileRef, { ...baseProf, createdAt: serverTimestamp() });
    }
    await updateDoc(userRef, {
      onboardingComplete: true,
      consent: {
        aiProcessing: draft.aiProcessingConsent,
        consentedAt: serverTimestamp(),
        policyVersion: POLICY_VERSION,
      },
      activeProfileId: targetProfileId,
    });
    return {
      uid,
      email: String(data.email || email),
      displayName: String(data.displayName || displayName),
      onboardingComplete: true,
      consent: {
        aiProcessing: draft.aiProcessingConsent,
        consentedAt: nowIso,
        policyVersion: POLICY_VERSION,
      },
      activeProfileId: targetProfileId,
      plan: data.plan || "free",
      planExpiresAt: data.planExpiresAt || null,
      usage: data.usage || {
        monthKey,
        aiSummaries: 0,
        ocrScans: 0,
        extraOcrCredits: 0,
      },
    };
  }

  return {
    uid,
    email: String(data.email || email),
    displayName: String(data.displayName || displayName),
    onboardingComplete: Boolean(data.onboardingComplete),
    consent: {
      aiProcessing: Boolean(data.consent?.aiProcessing),
      consentedAt: data.consent?.consentedAt ? toIsoString(data.consent.consentedAt) : null,
      policyVersion: String(data.consent?.policyVersion || POLICY_VERSION),
    },
    activeProfileId: String(data.activeProfileId || "primary"),
    plan: data.plan || "free",
    planExpiresAt: data.planExpiresAt || null,
    usage: data.usage || {
      monthKey,
      aiSummaries: 0,
      ocrScans: 0,
      extraOcrCredits: 0,
    },
  };
}

export async function fetchUserProfiles(uid: string): Promise<UserProfile[]> {
  const snap = await getDocs(collection(requireDb(), "users", uid, "profiles"));
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: String(data.name || "Me"),
      avatarEmoji: String(data.avatarEmoji || "🌟"),
      type: data.type === "kid" ? "kid" : "adult",
      dietTypes: Array.isArray(data.dietTypes) ? data.dietTypes : [],
      allergens: Array.isArray(data.allergens) ? data.allergens : [],
      customConcerns: String(data.customConcerns || ""),
      readingLevel: data.readingLevel === "detailed" ? "detailed" : "simple",
      createdAt: data.createdAt ? toIsoString(data.createdAt) : undefined,
      updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
    };
  });
}

export async function saveUserProfile(
  uid: string,
  profile: UserProfile
): Promise<void> {
  const ref = doc(requireDb(), "users", uid, "profiles", profile.id);
  const existing = await getDoc(ref);
  const payload = {
    name: profile.name.slice(0, 60),
    avatarEmoji: profile.avatarEmoji.slice(0, 16),
    type: profile.type,
    dietTypes: profile.dietTypes.slice(0, 11),
    allergens: profile.allergens.slice(0, 8),
    customConcerns: profile.customConcerns.slice(0, 300),
    readingLevel: profile.readingLevel,
    updatedAt: serverTimestamp(),
  };
  if (existing.exists()) {
    await updateDoc(ref, payload);
  } else {
    await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
  }
}

export async function removeUserProfile(uid: string, profileId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), "users", uid, "profiles", profileId));
}

export async function setActiveProfile(uid: string, profileId: string): Promise<void> {
  await updateDoc(doc(requireDb(), "users", uid), { activeProfileId: profileId });
}

export async function updateAiConsent(uid: string, aiProcessing: boolean): Promise<void> {
  await updateDoc(doc(requireDb(), "users", uid), {
    consent: {
      aiProcessing,
      consentedAt: serverTimestamp(),
      policyVersion: POLICY_VERSION,
    },
  });
}

export async function saveScanToHistory(
  uid: string,
  item: Omit<ScanHistoryItem, "id">
): Promise<string> {
  const id = `${item.barcode}_${Date.now()}`;
  const ref = doc(requireDb(), "users", uid, "scans", id);
  const scanTs = item.scannedAt ? Timestamp.fromDate(new Date(item.scannedAt)) : serverTimestamp();
  await setDoc(ref, {
    barcode: item.barcode,
    productName: item.productName.slice(0, 160),
    brand: item.brand.slice(0, 120),
    imageUrl: item.imageUrl ? item.imageUrl.slice(0, 500) : null,
    score: Math.max(0, Math.min(100, Math.round(item.score))),
    tag: item.tag,
    profileId: item.profileId.slice(0, 80),
    favorite: Boolean(item.favorite),
    allergenAlert: Boolean(item.allergenAlert),
    aiSummarySnapshot: item.aiSummarySnapshot ?? null,
    scannedAt: scanTs,
  });
  return id;
}

export async function fetchScanHistory(
  uid: string,
  maxItems = 50
): Promise<ScanHistoryItem[]> {
  const q = query(
    collection(requireDb(), "users", uid, "scans"),
    orderBy("scannedAt", "desc"),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      barcode: String(data.barcode || ""),
      productName: String(data.productName || "Unknown Product"),
      brand: String(data.brand || "Unknown Brand"),
      imageUrl: data.imageUrl ? String(data.imageUrl) : null,
      score: Number(data.score ?? 0),
      tag: data.tag === "GREEN" || data.tag === "RED" ? data.tag : "YELLOW",
      profileId: String(data.profileId || "primary"),
      favorite: Boolean(data.favorite),
      allergenAlert: Boolean(data.allergenAlert),
      aiSummarySnapshot: data.aiSummarySnapshot ?? null,
      scannedAt: toIsoString(data.scannedAt),
    };
  });
}

export async function toggleScanFavorite(
  uid: string,
  scanId: string,
  favorite: boolean
): Promise<void> {
  await updateDoc(doc(requireDb(), "users", uid, "scans", scanId), { favorite });
}

export async function deleteScanHistoryItem(uid: string, scanId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), "users", uid, "scans", scanId));
}
