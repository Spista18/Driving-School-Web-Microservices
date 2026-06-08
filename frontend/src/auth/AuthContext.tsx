import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { api, getStoredToken, setStoredToken } from "../lib/api";
import type { UserProfile } from "../lib/types";
import { firebaseAuth } from "../config/firebase";

interface AuthContextValue {
  token: string | null;
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile>;
  setUserProfile: (profile: UserProfile) => void;
}

const USER_KEY = "drivingschool.user";
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<UserProfile | null>(() => {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  });
  const [isLoading, setIsLoading] = useState(Boolean(token));
  const setUserProfile = useCallback((profile: UserProfile) => {
    setUser(profile);
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
  }, []);

  useEffect(() => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    api
      .getProfile()
      .then((profile) => {
        if (!cancelled) {
          setUserProfile(profile);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setToken(null);
          setUser(null);
          setStoredToken(null);
          localStorage.removeItem(USER_KEY);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [setUserProfile, token]);

  const loginWithGoogle = useCallback(async () => {
    if (!firebaseAuth) {
      throw new Error("Firebase web credentials are not configured");
    }

    const provider = new GoogleAuthProvider();
    const credential = await signInWithPopup(firebaseAuth, provider);
    const firebaseIdToken = await credential.user.getIdToken();
    const authResponse = await api.loginWithGoogle(firebaseIdToken);

    setStoredToken(authResponse.token);
    setToken(authResponse.token);
    setUserProfile(authResponse.user);
  }, [setUserProfile]);

  const logout = useCallback(async () => {
    if (firebaseAuth) {
      await signOut(firebaseAuth);
    }

    setStoredToken(null);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const profile = await api.getProfile();
    setUserProfile(profile);
    return profile;
  }, [setUserProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      isLoading,
      isAuthenticated: Boolean(token),
      loginWithGoogle,
      logout,
      refreshProfile,
      setUserProfile
    }),
    [isLoading, loginWithGoogle, logout, refreshProfile, setUserProfile, token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}
