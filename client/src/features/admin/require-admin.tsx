import type { JSX, ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';

import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/use-auth';

type RequireAdminProps = { children: ReactNode };

/**
 * Shows the admin area only to admins. A guest goes to login and comes back afterwards; a signed-in
 * non-admin is sent home without a hint of what's here. Display only: the API's requireAdmin is
 * what protects admin data (docs/admin.md).
 */
export function RequireAdmin({ children }: RequireAdminProps): JSX.Element {
  const { user, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="flex min-h-svh" aria-busy="true">
        <Skeleton className="hidden h-svh w-60 rounded-none md:block" />
        <div className="flex-1 p-8">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-8 h-10 w-full" />
          <Skeleton className="mt-2 h-10 w-full" />
          <Skeleton className="mt-2 h-10 w-full" />
        </div>
      </div>
    );
  }

  if (status === 'guest') {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  if (user?.role !== 'ADMIN') return <Navigate to="/" replace />;

  return <>{children}</>;
}
