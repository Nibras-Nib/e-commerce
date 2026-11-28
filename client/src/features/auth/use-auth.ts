import { useContext } from 'react';

import type { AuthContextValue } from './auth-context';
import { AuthContext } from './auth-context';

/** The current user. Role checks here are for display only; the server enforces access. */
export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
