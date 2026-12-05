import type { JSX, ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';

import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/use-auth';

type RequireSignedInProps = { children: ReactNode };

/**
 * Shows its children only to signed-in visitors. A guest goes to the login page and comes back
 * here afterwards. Display only: the API's requireAuth is what protects the data.
 */
export function RequireSignedIn({ children }: RequireSignedInProps): JSX.Element {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8" aria-busy="true">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="mt-8 h-20 w-full" />
        <Skeleton className="mt-3 h-20 w-full" />
      </div>
    );
  }

  if (status === 'guest') {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  return <>{children}</>;
}
