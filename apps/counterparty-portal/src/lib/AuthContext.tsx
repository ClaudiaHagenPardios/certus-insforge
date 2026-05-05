import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { authSDK } from './sdk';
import { useAutoRefresh } from './useAutoRefresh';
import { encryptToken, decryptToken } from './crypto';
import type { LoginResponse } from '../sdk/index';

interface User {
  id: string;
  email: string;
  emailVerified: boolean;
  profile: { name?: string; company_name?: string; role?: string };
}

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  error: string | null;
}

interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
}

const TOKEN_KEY = 'cp_auth_token';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    loading: true,
    error: null,
  });

  useAutoRefresh(TOKEN_KEY);

  // Restore session on mount
  useEffect(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const decryptedToken = decryptToken(parsed.token);
        setState({
          user: parsed.user,
          token: decryptedToken,
          loading: false,
          error: null,
        });
      } catch {
        localStorage.removeItem(TOKEN_KEY);
        setState((s) => ({ ...s, loading: false }));
      }
    } else {
      setState((s) => ({ ...s, loading: false }));
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const result = await authSDK.login({ email, password, portal: 'counterparty' });

      if ('mfaRequired' in result && result.mfaRequired) {
        return { error: 'MFA is required. Please contact your administrator.' };
      }

      const loginResult = result as LoginResponse;
      if (!loginResult.token || !loginResult.user) return { error: 'Invalid server response' };

      // Map the auth-sdk user to the CP user shape
      const user: User = {
        id: loginResult.user.id,
        email: loginResult.user.email,
        emailVerified: true,
        profile: {
          name: loginResult.user.displayName ?? undefined,
          role: loginResult.user.role,
        },
      };

      const session = { token: encryptToken(loginResult.token), user };
      localStorage.setItem(TOKEN_KEY, JSON.stringify(session));

      setState({
        user,
        token: loginResult.token,
        loading: false,
        error: null,
      });

      return {};
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network error';
      return { error: message };
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authSDK.logout();
    } catch {
      // best-effort
    }
    localStorage.removeItem(TOKEN_KEY);
    setState({ user: null, token: null, loading: false, error: null });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
