import type { AuthUser } from '@ecommerce/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { JSX, ReactNode } from 'react';

import { ApiRequestError } from '@/lib/api-client';

import { getMe, logout as logoutRequest } from './auth-api';
import type { AuthContextValue, AuthStatus } from './auth-context';
import { AuthContext } from './auth-context';

type AuthProviderProps = { children: ReactNode };

export function AuthProvider({ children }: AuthProviderProps): JSX.Element {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    let cancelled = false;

    async function loadCurrentUser(): Promise<void> {
      try {
        const me = await getMe();
        if (cancelled) return;
        setUserState(me);
        setStatus('authenticated');
      } catch (error) {
        if (cancelled) return;
        // 401 just means signed out; anything else also leaves the visitor browsing as a guest.
        if (!(error instanceof ApiRequestError)) console.error(error);
        setUserState(null);
        setStatus('guest');
      }
    }

    void loadCurrentUser();
    return () => {
      cancelled = true;
    };
  }, []);

  const setUser = useCallback((next: AuthUser) => {
    setUserState(next);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    await logoutRequest();
    setUserState(null);
    setStatus('guest');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, status, setUser, logout }),
    [user, status, setUser, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
