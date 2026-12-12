import { createContext, ReactNode, useCallback, useContext, useState } from 'react';
import { api } from '../lib/api';
import { AuthResponse, User } from '../types/api';

interface AuthState {
  token: string | null;
  user: User | null;
}

interface AuthContextValue extends AuthState {
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<AuthResponse>;
  loginDemo: (role?: 'user' | 'admin') => Promise<AuthResponse>;
  register: (name: string, email: string, password: string) => Promise<AuthResponse>;
  logout: () => void;
}

const STORAGE_KEY = 'mintpass_auth';

function loadStoredAuth(): AuthState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw) as AuthState;
    if (parsed && typeof parsed.token === 'string' && parsed.user) {
      return parsed;
    }
  } catch {
    // Ignore malformed storage
  }
  return { token: null, user: null };
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Provides persisted JWT authentication state, role flags (`isAdmin`), and auth actions. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(() => loadStoredAuth());

  const persistAuth = useCallback((next: AuthResponse) => {
    const state: AuthState = { token: next.token, user: next.user };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    setAuth(state);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.login({ email, password });
      persistAuth(res);
      return res;
    },
    [persistAuth]
  );

  const loginDemo = useCallback(
    async (role: 'user' | 'admin' = 'user') => {
      const res = await api.demoLogin(role);
      persistAuth(res);
      return res;
    },
    [persistAuth]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await api.register({ name, email, password });
      persistAuth(res);
      return res;
    },
    [persistAuth]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setAuth({ token: null, user: null });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token: auth.token,
        user: auth.user,
        isAuthenticated: Boolean(auth.token && auth.user),
        isAdmin: auth.user?.role === 'admin',
        login,
        loginDemo,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/** Hook to access the current MintPass authentication state and actions. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
