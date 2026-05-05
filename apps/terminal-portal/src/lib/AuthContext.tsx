import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { authSDK } from './sdk';
import { useAutoRefresh } from './useAutoRefresh';
import type { LoginResponse, MFARequiredResponse } from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface User {
  id: string;
  tenantId: string;
  email: string;
  role: string;
  portal: string;
  displayName: string | null;
  mfaEnrolled: boolean;
}

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ error?: string; mfaRequired?: boolean }>;
  signOut: () => Promise<void>;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const TOKEN_KEY = 'certus_token';
const USER_KEY = 'certus_user';
const PORTAL = 'terminal';

/**
 * Decode a JWT payload without verifying the signature.
 * Used client-side only to check the `exp` claim.
 */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const base64 = token.split('.')[1];
    if (!base64) return null;
    const json = atob(base64.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function isTokenExpired(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number') return true;
  return payload.exp * 1000 < Date.now() + 30_000;
}

/* ------------------------------------------------------------------ */
/*  Context                                                            */
/* ------------------------------------------------------------------ */

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    loading: true,
  });

  useAutoRefresh(TOKEN_KEY);

  /* ---------- bootstrap from localStorage ---------- */
  useEffect(() => {
    try {
      const storedToken = localStorage.getItem(TOKEN_KEY);
      const storedUser = localStorage.getItem(USER_KEY);

      if (storedToken && storedUser && !isTokenExpired(storedToken)) {
        setState({
          token: storedToken,
          user: JSON.parse(storedUser) as User,
          loading: false,
        });
        return;
      }
    } catch {
      // corrupted storage - fall through to clear
    }

    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setState({ user: null, token: null, loading: false });
  }, []);

  /* ---------- signIn ---------- */
  const signIn = useCallback(
    async (
      email: string,
      password: string,
    ): Promise<{ error?: string; mfaRequired?: boolean }> => {
      try {
        const result = await authSDK.login({ email, password, portal: PORTAL });

        if ('mfaRequired' in result && (result as MFARequiredResponse).mfaRequired) {
          return { mfaRequired: true };
        }

        const loginResult = result as LoginResponse;
        const token = loginResult.token;
        const user: User = loginResult.user;

        if (!token || !user) {
          return { error: 'Invalid response from authentication service.' };
        }

        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(USER_KEY, JSON.stringify(user));

        // Sync custom JWT to Supabase Realtime so WebSocket connects with the right token
        try {
          const { syncRealtimeAuth } = await import('./insforge');
          syncRealtimeAuth();
        } catch { /* best-effort */ }

        setState({ user, token, loading: false });
        return {};
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'An unexpected error occurred.';
        return { error: message };
      }
    },
    [],
  );

  /* ---------- signOut ---------- */
  const signOut = useCallback(async () => {
    try {
      await authSDK.logout();
    } catch {
      // best-effort - still clear local state
    }

    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setState({ user: null, token: null, loading: false });
  }, []);

  /* ---------- render ---------- */
  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
