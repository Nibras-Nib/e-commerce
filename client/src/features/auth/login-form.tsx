import { loginBodySchema } from '@ecommerce/shared';
import type { LoginBody } from '@ecommerce/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import type { JSX } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';

import { login } from './auth-api';
import { AuthField } from './auth-field';
import { applyServerErrors } from './apply-server-errors';
import { useAuth } from './use-auth';

const FIELDS = ['email', 'password'] as const;

type LoginFormProps = { onSuccess: () => void };

export function LoginForm({ onSuccess }: LoginFormProps): JSX.Element {
  const { setUser } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginBody>({
    resolver: zodResolver(loginBodySchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginBody): Promise<void> {
    try {
      const user = await login(values);
      setUser(user);
      onSuccess();
    } catch (error) {
      applyServerErrors(error, FIELDS, setError);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      {errors.root?.server?.message && (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
        >
          {errors.root.server.message}
        </p>
      )}
      <AuthField
        id="login-email"
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <AuthField
        id="login-password"
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button
        type="submit"
        size="lg"
        disabled={isSubmitting}
        className="mt-1 h-12 rounded-full text-base"
      >
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
