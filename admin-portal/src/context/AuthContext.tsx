import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  auth,
  GoogleAuthProvider,
  isFirebaseConfigured,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from '../lib/firebase';
import { adminApi, setApiDemoMode } from '../lib/api';
import type { RoleName } from '../types/admin';

export const TRIAL_ADMIN_EMAIL = 'admin@lakkimarket.pk';
export const TRIAL_ADMIN_PASSWORD = 'LakkiAdmin@2026';

interface AdminIdentity {
  id: string;
  name: string;
  email: string;
  roles: RoleName[];
}

interface AuthContextValue {
  admin: AdminIdentity | null;
  loading: boolean;
  firebaseReady: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  hasRole: (...roles: RoleName[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const TRIAL_STORAGE_KEY = 'laki_admin_trial_session';

const TRIAL_IDENTITY: AdminIdentity = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Guldar Shah',
  email: TRIAL_ADMIN_EMAIL,
  roles: ['USER', 'ADMIN', 'SUPER_ADMIN'],
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (localStorage.getItem(TRIAL_STORAGE_KEY) === 'true') {
      setApiDemoMode(true);
      setAdmin(TRIAL_IDENTITY);
      setLoading(false);
      return;
    }

    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser: User | null) => {
      if (!fbUser) {
        setAdmin(null);
        setLoading(false);
        return;
      }
      try {
        setApiDemoMode(false);
        const health = await adminApi.checkAdminHealth();
        setAdmin({
          id: health.adminId,
          name:
            fbUser.displayName ||
            fbUser.email?.split('@')[0] ||
            'Administrator',
          email: fbUser.email || '',
          roles: (health.roles as RoleName[]) || ['ADMIN'],
        });
      } catch {
        await signOut(auth!).catch(() => {});
        setAdmin(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const loginWithEmail = async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (
      normalizedEmail === TRIAL_ADMIN_EMAIL &&
      password === TRIAL_ADMIN_PASSWORD
    ) {
      localStorage.setItem(TRIAL_STORAGE_KEY, 'true');
      setApiDemoMode(true);
      setAdmin(TRIAL_IDENTITY);
      return;
    }

    if (!auth) {
      throw new Error('Invalid admin email or password');
    }

    localStorage.removeItem(TRIAL_STORAGE_KEY);
    setApiDemoMode(false);
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    try {
      const health = await adminApi.checkAdminHealth();
      setAdmin({
        id: health.adminId,
        name: cred.user.displayName || email.split('@')[0] || 'Administrator',
        email: cred.user.email || email,
        roles: health.roles as RoleName[],
      });
    } catch (err) {
      await signOut(auth).catch(() => {});
      setAdmin(null);
      throw new Error(
        err instanceof Error
          ? err.message
          : 'Access denied: This account does not have Admin privileges.',
      );
    }
  };

  const loginWithGoogle = async () => {
    if (!auth) throw new Error('Google Sign-In is not configured yet');
    localStorage.removeItem(TRIAL_STORAGE_KEY);
    setApiDemoMode(false);
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    try {
      const health = await adminApi.checkAdminHealth();
      setAdmin({
        id: health.adminId,
        name:
          cred.user.displayName ||
          cred.user.email?.split('@')[0] ||
          'Administrator',
        email: cred.user.email || '',
        roles: health.roles as RoleName[],
      });
    } catch (err) {
      await signOut(auth).catch(() => {});
      setAdmin(null);
      throw new Error(
        err instanceof Error
          ? err.message
          : 'Access denied: This account does not have Admin privileges.',
      );
    }
  };

  const logout = async () => {
    localStorage.removeItem(TRIAL_STORAGE_KEY);
    setApiDemoMode(false);
    if (auth?.currentUser) {
      await signOut(auth).catch(() => {});
    }
    setAdmin(null);
  };

  const hasRole = (...roles: RoleName[]) => {
    if (!admin) return false;
    return roles.some((r) => admin.roles.includes(r));
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        loading,
        firebaseReady: isFirebaseConfigured,
        loginWithEmail,
        loginWithGoogle,
        logout,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
