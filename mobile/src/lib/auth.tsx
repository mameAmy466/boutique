import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, loadToken, saveToken, setUnauthorizedHandler } from './api';
import type { CashSession, User } from './types';

interface AuthState {
  ready: boolean;
  user: User | null;
  /** Session de caisse ouverte par l'utilisateur connecté (nécessaire pour vendre). */
  session: CashSession | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<CashSession | null>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<CashSession | null>(null);

  const refreshSession = useCallback(async () => {
    const me = await api.get<User>('/me');
    const sessions = await api.get<CashSession[]>('/cash-sessions');
    const mine = sessions.find((s) => s.status === 'open' && s.user_id === me.id) ?? null;
    setSession(mine);
    return mine;
  }, []);

  const signOut = useCallback(async () => {
    api.post('/logout').catch(() => undefined);
    await saveToken(null);
    setUser(null);
    setSession(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      saveToken(null);
      setUser(null);
      setSession(null);
    });
    (async () => {
      try {
        if (await loadToken()) {
          setUser(await api.get<User>('/me'));
          await refreshSession().catch(() => null);
        }
      } catch {
        await saveToken(null);
      } finally {
        setReady(true);
      }
    })();
    return () => setUnauthorizedHandler(null);
  }, [refreshSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<{ token: string; user: User }>('/login', { email, password });
      await saveToken(res.token);
      setUser(res.user);
      await refreshSession().catch(() => null);
    },
    [refreshSession],
  );

  const value = useMemo<AuthState>(() => {
    const slug = user?.role?.slug;
    return {
      ready,
      user,
      session,
      isSuperAdmin: slug === 'super_admin',
      isAdmin: slug === 'super_admin' || slug === 'admin_boutique',
      signIn,
      signOut,
      refreshSession,
    };
  }, [ready, user, session, signIn, signOut, refreshSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
