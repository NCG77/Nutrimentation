"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import {
  User,
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import { getClientAuth, isFirebaseClientConfigured } from "../lib/firebase";
import { logErrorForDebug } from "../lib/errorHandler";
import { apiFetch } from "../lib/apiClient";
import { clearByokConfig } from "../lib/byokStorage";
import {
  clearOnboardingDraft,
  loadOnboardingDraft,
} from "../lib/onboardingDraft";
import {
  broadcastAuthEvent,
  getOrCreateSessionId,
  subscribeAuthEvents,
} from "../lib/sessionManager";
import {
  ensureUserAccountAndFlushDraft,
  fetchUserProfiles,
  setActiveProfile as persistActiveProfile,
} from "../lib/userDb";
import { SessionRecord, UserAccount, UserProfile } from "../lib/types";

interface AuthContextType {
  user: User | null;
  account: UserAccount | null;
  profiles: UserProfile[];
  activeProfile: UserProfile | null;
  loading: boolean;
  currentSessionId: string;
  signIn: (email: string, password: string, keepSignedIn?: boolean) => Promise<void>;
  signUp: (email: string, password: string, keepSignedIn?: boolean) => Promise<void>;
  signInWithGoogle: (keepSignedIn?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  switchProfile: (profileId: string) => Promise<void>;
  listSessions: () => Promise<SessionRecord[]>;
  revokeOtherSessions: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function requireClientAuth() {
  const clientAuth = getClientAuth();
  if (!clientAuth) {
    throw new Error("Firebase is not configured in this environment.");
  }
  return clientAuth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(isFirebaseClientConfigured);
  const [currentSessionId] = useState(() => getOrCreateSessionId());

  const registerDeviceSession = useCallback(async () => {
    try {
      await apiFetch("/api/auth/session", {
        method: "POST",
        body: JSON.stringify({ sessionId: currentSessionId }),
      });
    } catch {
      // Non-blocking heartbeat
    }
  }, [currentSessionId]);

  const hydrateUser = useCallback(
    async (firebaseUser: User) => {
      try {
        const draft = loadOnboardingDraft();
        const acc = await ensureUserAccountAndFlushDraft(
          firebaseUser.uid,
          firebaseUser.email || "",
          firebaseUser.displayName || "",
          draft
        );
        if (draft) {
          clearOnboardingDraft();
        }
        const userProfiles = await fetchUserProfiles(firebaseUser.uid);
        setAccount(acc);
        setProfiles(userProfiles);
        void registerDeviceSession();
      } catch (err) {
        logErrorForDebug(err, "AuthContext.hydrateUser");
      }
    },
    [registerDeviceSession]
  );

  const localCleanup = useCallback(() => {
    clearOnboardingDraft();
    clearByokConfig();
    setAccount(null);
    setProfiles([]);
    setUser(null);
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem("nutrimentation_preferences");
      } catch {
        // Ignore
      }
    }
  }, []);

  useEffect(() => {
    const clientAuth = getClientAuth();
    if (!clientAuth) {
      return;
    }
    const unsubscribe = onAuthStateChanged(clientAuth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await hydrateUser(firebaseUser);
      } else {
        setAccount(null);
        setProfiles([]);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [hydrateUser]);

  // Multi-tab logout & remote session revocation sync
  useEffect(() => {
    return subscribeAuthEvents(async () => {
      const clientAuth = getClientAuth();
      if (clientAuth?.currentUser) {
        await signOut(clientAuth).catch(() => {});
      }
      localCleanup();
    });
  }, [localCleanup]);

  // Proactive token refresh when returning to PWA tab from background
  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        const current = getClientAuth()?.currentUser;
        if (current) {
          current.getIdToken(false).catch(() => {});
        }
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const applyPersistence = async (keepSignedIn: boolean) => {
    const clientAuth = requireClientAuth();
    await setPersistence(
      clientAuth,
      keepSignedIn ? browserLocalPersistence : browserSessionPersistence
    );
  };

  const signIn = async (email: string, password: string, keepSignedIn = true) => {
    try {
      await applyPersistence(keepSignedIn);
      const cred = await signInWithEmailAndPassword(requireClientAuth(), email, password);
      await hydrateUser(cred.user);
    } catch (error) {
      logErrorForDebug(error, "AuthContext.signIn");
      throw error;
    }
  };

  const signUp = async (email: string, password: string, keepSignedIn = true) => {
    try {
      await applyPersistence(keepSignedIn);
      const cred = await createUserWithEmailAndPassword(requireClientAuth(), email, password);
      await hydrateUser(cred.user);
    } catch (error) {
      logErrorForDebug(error, "AuthContext.signUp");
      throw error;
    }
  };

  const signInWithGoogle = async (keepSignedIn = true) => {
    try {
      await applyPersistence(keepSignedIn);
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(requireClientAuth(), provider);
      await hydrateUser(cred.user);
    } catch (error) {
      logErrorForDebug(error, "AuthContext.signInWithGoogle");
      throw error;
    }
  };

  const logout = async () => {
    const clientAuth = getClientAuth();
    if (clientAuth) {
      await signOut(clientAuth);
    }
    localCleanup();
    broadcastAuthEvent("LOGOUT");
  };

  const refreshAccount = useCallback(async () => {
    const current = getClientAuth()?.currentUser;
    if (current) {
      await hydrateUser(current);
    }
  }, [hydrateUser]);

  const switchProfile = async (profileId: string) => {
    if (!user || !account) return;
    await persistActiveProfile(user.uid, profileId);
    setAccount({ ...account, activeProfileId: profileId });
  };

  const listSessions = useCallback(async (): Promise<SessionRecord[]> => {
    try {
      const res = await apiFetch<{ success: boolean; sessions: SessionRecord[] }>(
        "/api/auth/session"
      );
      return res.sessions || [];
    } catch {
      return [];
    }
  }, []);

  const revokeOtherSessions = useCallback(async (): Promise<void> => {
    await apiFetch("/api/auth/revoke-others", {
      method: "POST",
      body: JSON.stringify({ currentSessionId }),
    });
  }, [currentSessionId]);

  const activeProfile =
    profiles.find((p) => p.id === account?.activeProfileId) || profiles[0] || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        account,
        profiles,
        activeProfile,
        loading,
        currentSessionId,
        signIn,
        signUp,
        signInWithGoogle,
        logout,
        refreshAccount,
        switchProfile,
        listSessions,
        revokeOtherSessions,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
