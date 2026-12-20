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

interface AdminIdentity {
  id: string;
  name: string;
  email: string;
  roles: RoleName[];
  isDemo: boolean;
}

interface AuthContextValue {
  admin: AdminIdentity | null;
  loading: boolean;
  firebaseReady: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  enterDemoMode: () => void;
  logout: () => Promise<void>;
  hasRole: (...roles: RoleName[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const DEMO_STORAGE_KEY = 'laki_admin_demo_mode';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (localStorage.getItem(DEMO_STORAGE_KEY) === 'true') {
      setApiDemoMode(true);
      setAdmin({
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Guldar Shah',
        email: 'admin@lakkimarket.pk',
        roles: ['USER', 'ADMIN', 'SUPER_ADMIN'],
        isDemo: true,
      });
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
          name: fbUser.displayName || 'Administrator',
          email: fbUser.email || '',
          roles: (health.roles as RoleName[]) || ['ADMIN'],
          isDemo: false,
        });
      } catch {
        setAdmin(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const loginWithEmail = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase is not configured in .env');
    setApiDemoMode(false);
    localStorage.removeItem(DEMO_STORAGE_KEY);
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const health = await adminApi.checkAdminHealth();
    setAdmin({
      id: health.adminId,
      name: cred.user.displayName || 'Administrator',
      email: cred.user.email || email,
      roles: health.roles as RoleName[],
      isDemo: false,
    });
  };

  const loginWithGoogle = async () => {
    if (!auth) throw new Error('Firebase is not configured in .env');
    setApiDemoMode(false);
    localStorage.removeItem(DEMO_STORAGE_KEY);
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const health = await adminApi.checkAdminHealth();
    setAdmin({
      id: health.adminId,
      name: cred.user.displayName || 'Administrator',
      email: cred.user.email || '',
      roles: health.roles as RoleName[],
      isDemo: false,
    });
  };

  const enterDemoMode = () => {
    localStorage.setItem(DEMO_STORAGE_KEY, 'true');
    setApiDemoMode(true);
    setAdmin({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Guldar Shah',
      email: 'admin@lakkimarket.pk',
      roles: ['USER', 'ADMIN', 'SUPER_ADMIN'],
      isDemo: true,
    });
  };

  const logout = async () => {
    localStorage.removeItem(DEMO_STORAGE_KEY);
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
        enterDemoMode,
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
