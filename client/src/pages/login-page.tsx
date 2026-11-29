import type { JSX } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';

import { AuthLayout } from '@/features/auth/auth-layout';
import { LoginForm } from '@/features/auth/login-form';
import { safeRedirect } from '@/features/auth/safe-redirect';
import { useAuth } from '@/features/auth/use-auth';

export function LoginPage(): JSX.Element {
  const { status } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get('redirect'));

  if (status === 'authenticated') return <Navigate to={redirectTo} replace />;

  const signupLink =
    redirectTo === '/' ? '/signup' : `/signup?redirect=${encodeURIComponent(redirectTo)}`;

  return (
    <AuthLayout
      title="Welcome back"
      intro="Sign in to see your orders and keep your cart on every device."
      panelLine="Every order you place, kept in one place."
      footer={
        <>
          New here?{' '}
          <Link
            to={signupLink}
            className="text-foreground underline decoration-gold-deep underline-offset-4"
          >
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm onSuccess={() => void navigate(redirectTo, { replace: true })} />
    </AuthLayout>
  );
}
