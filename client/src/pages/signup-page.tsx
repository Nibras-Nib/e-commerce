import type { JSX } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';

import { AuthLayout } from '@/features/auth/auth-layout';
import { safeRedirect } from '@/features/auth/safe-redirect';
import { SignupForm } from '@/features/auth/signup-form';
import { useAuth } from '@/features/auth/use-auth';

export function SignupPage(): JSX.Element {
  const { status } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get('redirect'));

  if (status === 'authenticated') return <Navigate to={redirectTo} replace />;

  const loginLink =
    redirectTo === '/' ? '/login' : `/login?redirect=${encodeURIComponent(redirectTo)}`;

  return (
    <AuthLayout
      title="Create your account"
      intro="An account keeps your order history. You can still shop and order without one."
      panelLine="Gold you wear daily, orders you can look back on."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to={loginLink}
            className="text-foreground underline decoration-gold-deep underline-offset-4"
          >
            Sign in
          </Link>
        </>
      }
    >
      <SignupForm onSuccess={() => void navigate(redirectTo, { replace: true })} />
    </AuthLayout>
  );
}
