import type { AuthUser } from '@ecommerce/shared';
import { createContext } from 'react';

export type AuthStatus = 'loading' | 'authenticated' | 'guest';

export type AuthContextValue = {
  user: AuthUser | null;
  status: AuthStatus;
  /** Called after a successful login or signup. */
  setUser: (user: AuthUser) => void;
  logout: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
