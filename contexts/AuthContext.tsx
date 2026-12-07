import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { User, AuthSession, SignInCredentials, RegisterCredentials } from '../types';
import {
  signInWithEmail,
  registerWithEmail,
  signInWithGoogle,
  restoreSession,
  signOut as authSignOut,
  updateUserRole,
} from '../services/auth/authService';
import { logActivity } from '../services/admin/activityLog';
import { isAccountLockedError } from '../services/auth/loginLimiter';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (credentials: SignInCredentials) => Promise<void>;
  register: (credentials: RegisterCredentials) => Promise<void>;
  googleSignIn: (googleUser: { id: string; email: string; name: string; picture?: string }) => Promise<{ isNewUser: boolean }>;
  signOut: () => Promise<void>;
  setRole: (role: User['role']) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Phones: bring down this user's own budgets, trips, expenses and favorites after sign-in. */
async function syncAfterSignIn(): Promise<void> {
  try {
    const { requestSync } = await import('../database/migrations/init');
    await requestSync();
  } catch { /* offline: synced later */ }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    // Safety net: no matter what, clear the splash after 4 seconds
    const safetyTimer = setTimeout(() => {
      if (!cancelled) setIsLoading(false);
    }, 4000);

    async function init() {
      // First ensure the DB is open and migrated — this must complete before
      // anything else touches SQLite, including restoreSession and seed.
      try {
        const { getDatabase } = await import('../database/migrations/init');
        await getDatabase();
      } catch (e) {
        console.error('DB init error:', e);
      }

      try {
        const session = await Promise.race([
          restoreSession(),
          new Promise<null>(resolve => setTimeout(() => resolve(null), 3000)),
        ]);
        if (!cancelled && session) setUser(session.user);
      } catch (e) {
        console.error('Session restore error:', e);
      } finally {
        clearTimeout(safetyTimer);
        if (!cancelled) setIsLoading(false);
      }

      // Seed runs after DB is confirmed open — getDatabase() returns the
      // cached promise so no second open occurs.
      try {
        const { seedDatabase } = await import('../database/seeds');
        await seedDatabase();
      } catch (e) {
        console.error('Seed error:', e);
      }
    }

    init();
    return () => { cancelled = true; clearTimeout(safetyTimer); };
  }, []);

  const signIn = useCallback(async (credentials: SignInCredentials) => {
    let session: AuthSession;
    try {
      session = await signInWithEmail(credentials);
    } catch (e) {
      const action = isAccountLockedError(e) ? (e.justLocked ? 'account_locked' : 'sign_in_locked') : 'sign_in_failed';
      logActivity({ userId: null, action, entityType: 'system', entityId: 'auth', entityName: credentials.email });
      throw e;
    }
    setUser(session.user);
    void syncAfterSignIn();
    logActivity({ userId: session.user.id, action: 'signed_in', entityType: 'user', entityId: session.user.id, entityName: session.user.displayName });
  }, []);

  const register = useCallback(async (credentials: RegisterCredentials) => {
    const session = await registerWithEmail(credentials);
    setUser(session.user);
    void syncAfterSignIn();
    logActivity({ userId: session.user.id, action: 'registered', entityType: 'user', entityId: session.user.id, entityName: session.user.displayName, details: session.user.role });
  }, []);

  const googleSignIn = useCallback(async (googleUser: {
    id: string; email: string; name: string; picture?: string;
  }) => {
    const { session, isNewUser } = await signInWithGoogle(googleUser);
    setUser(session.user);
    void syncAfterSignIn();
    logActivity({ userId: session.user.id, action: isNewUser ? 'registered' : 'signed_in_google', entityType: 'user', entityId: session.user.id, entityName: session.user.displayName, details: 'Google' });
    return { isNewUser };
  }, []);

  const signOut = useCallback(async () => {
    if (user) await logActivity({ userId: user.id, action: 'signed_out', entityType: 'user', entityId: user.id, entityName: user.displayName });
    await authSignOut();
    const { signOutGoogle } = await import('../services/auth/googlePrompt');
    await signOutGoogle();
    setUser(null);
  }, [user]);

  const setRole = useCallback(async (role: User['role']) => {
    if (!user) return;
    await updateUserRole(user.id, role);
    setUser(prev => prev ? { ...prev, role } : null);
    logActivity({ userId: user.id, action: 'role_set', entityType: 'user', entityId: user.id, entityName: user.displayName, details: role });
  }, [user]);

  return (
    <AuthContext.Provider value={{
      user,
      isLoading,
      isAuthenticated: !!user,
      signIn,
      register,
      googleSignIn,
      signOut,
      setRole,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
