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
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import { getClientAuth, isFirebaseClientConfigured } from "../lib/firebase";
import { logErrorForDebug } from "../lib/errorHandler";
import {
  clearOnboardingDraft,
  loadOnboardingDraft,
} from "../lib/onboardingDraft";
import {
  ensureUserAccountAndFlushDraft,
  fetchUserProfiles,
  setActiveProfile as persistActiveProfile,
} from "../lib/userDb";
import { UserAccount, UserProfile } from "../lib/types";

interface AuthContextType {
  user: User | null;
  account: UserAccount | null;
  profiles: UserProfile[];
  activeProfile: UserProfile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  switchProfile: (profileId: string) => Promise<void>;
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

  const hydrateUser = useCallback(async (firebaseUser: User) => {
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
    } catch (err) {
      logErrorForDebug(err, "AuthContext.hydrateUser");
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

  const signIn = async (email: string, password: string) => {
    try {
      const cred = await signInWithEmailAndPassword(requireClientAuth(), email, password);
      await hydrateUser(cred.user);
    } catch (error) {
      logErrorForDebug(error, "AuthContext.signIn");
      // Rethrow ORIGINAL Firebase error so `error.code` is preserved!
      throw error;
    }
  };

  const signUp = async (email: string, password: string) => {
    try {
      const cred = await createUserWithEmailAndPassword(requireClientAuth(), email, password);
      await hydrateUser(cred.user);
    } catch (error) {
      logErrorForDebug(error, "AuthContext.signUp");
      throw error;
    }
  };

  const signInWithGoogle = async () => {
    try {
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
    clearOnboardingDraft();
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
        signIn,
        signUp,
        signInWithGoogle,
        logout,
        refreshAccount,
        switchProfile,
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
