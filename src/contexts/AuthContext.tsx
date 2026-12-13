import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, signOut, deleteUser, type User } from 'firebase/auth';
import { auth, testConnection } from '../lib/firebase';
import {
  checkIsAdmin,
  deleteAccountAndData,
  getUserProfile,
} from '../services/lokerService';
import type { UserProfile } from '../types/loker';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  isConnected: boolean;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
  deleteCurrentAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [isConnected, setIsConnected] = useState(true);

  const loadUserState = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setIsAdmin(false);
      return;
    }
    try {
      const [userProf, adminFlag] = await Promise.all([
        getUserProfile(user.uid).catch(() => null),
        checkIsAdmin(user.uid, user.email, user.emailVerified),
      ]);
      setProfile(userProf);
      setIsAdmin(adminFlag);
    } catch {
      setProfile(null);
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    testConnection().then(setIsConnected);

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await loadUserState(user);
      setAuthReady(true);
    });

    return unsubscribe;
  }, [loadUserState]);

  const refreshProfile = useCallback(async () => {
    await loadUserState(auth.currentUser);
  }, [loadUserState]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setIsAdmin(false);
  }, []);

  const deleteCurrentAccount = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    await deleteAccountAndData(user.uid);
    try {
      await deleteUser(user);
    } catch {
      // If recent login required for Auth deletion, sign out after wiping Firestore data
      await signOut(auth);
    }
    setProfile(null);
    setIsAdmin(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        isAdmin,
        authReady,
        isConnected,
        refreshProfile,
        logout,
        deleteCurrentAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
