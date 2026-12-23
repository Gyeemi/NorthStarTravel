import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, get, post, setCsrf } from '../lib/api';
import type { AuthUser } from '../lib/types';

interface Ctx { user: AuthUser | null; loading: boolean; login: (e: string, p: string) => Promise<void>; logout: () => Promise<void>; can: (perm: string) => boolean }
const AuthCtx = createContext<Ctx>(null as any);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    get<{ user: AuthUser; csrfToken: string }>('/api/auth/me')
      .then((r) => { setCsrf(r.csrfToken); setUser(r.user); })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
    const out = () => { setUser(null); setCsrf(null); };
    window.addEventListener('nst:unauthorized', out);
    return () => window.removeEventListener('nst:unauthorized', out);
  }, []);
  const login = useCallback(async (email: string, password: string) => {
    const r = await post<{ user: AuthUser; csrfToken: string }>('/api/auth/login', { email, password });
    setCsrf(r.csrfToken);
    setUser(r.user);
  }, []);
  const logout = useCallback(async () => {
    try { await post('/api/auth/logout'); } catch (e) { if (!(e instanceof ApiError)) throw e; }
    setCsrf(null);
    setUser(null);
  }, []);
  const can = useCallback((p: string) => !!user?.permissions.includes(p), [user]);
  return <AuthCtx.Provider value={{ user, loading, login, logout, can }}>{children}</AuthCtx.Provider>;
}
