import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

import { apiGet, apiPost } from '@/lib/api';

const TOKEN_KEY = 'adrenaline.jwt';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'USER' | 'COMPANY' | 'ADMIN';
  city?: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; password: string; city?: string }) => Promise<void>;
  oauthLogin: (code: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function readToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(TOKEN_KEY) ?? null;
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch { return null; }
}

async function writeToken(value: string | null): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (value) globalThis.localStorage?.setItem(TOKEN_KEY, value);
      else globalThis.localStorage?.removeItem(TOKEN_KEY);
    } catch { /* armazenamento do navegador indisponível */ }
    return;
  }
  if (value) await SecureStore.setItemAsync(TOKEN_KEY, value);
  else await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const saved = await readToken();
      if (!alive) return;
      if (saved) {
        try {
          const result = await apiGet<{ user: AuthUser }>('/auth/me', saved);
          if (alive) { setToken(saved); setUser(result.user); }
        } catch { await writeToken(null); }
      }
      if (alive) setReady(true);
    })();
    return () => { alive = false; };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiPost<{ access_token: string; user: AuthUser }>('/auth/login', { email, password });
    await writeToken(result.access_token);
    setToken(result.access_token);
    setUser(result.user);
  }, []);

  const register = useCallback(async (data: { name: string; email: string; password: string; city?: string }) => {
    const result = await apiPost<{ access_token: string; user: AuthUser }>('/auth/register', data);
    await writeToken(result.access_token);
    setToken(result.access_token);
    setUser(result.user);
  }, []);

  const oauthLogin = useCallback(async (code: string) => {
    const result = await apiPost<{ access_token: string; user: AuthUser }>('/auth/oauth/exchange', { code });
    await writeToken(result.access_token);
    setToken(result.access_token);
    setUser(result.user);
  }, []);

  const logout = useCallback(async () => {
    await writeToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, token, ready, login, register, oauthLogin, logout }), [user, token, ready, login, register, oauthLogin, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth precisa estar dentro de AuthProvider.');
  return value;
}

