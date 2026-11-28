import { signupBodySchema } from '@ecommerce/shared';
import type { SignupBody } from '@ecommerce/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import type { JSX } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';

import { signup } from './auth-api';
import { AuthField } from './auth-field';
import { applyServerErrors } from './apply-server-errors';
import { useAuth } from './use-auth';

const FIELDS = ['name', 'email', 'password'] as const;

type SignupFormProps = { onSuccess: () => void };

export function SignupForm({ onSuccess }: SignupFormProps): JSX.Element {
  const { setUser } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupBody>({
    resolver: zodResolver(signupBodySchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  async function onSubmit(values: SignupBody): Promise<void> {
    try {
      const user = await signup(values);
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
        id="signup-name"
        label="Name"
        autoComplete="name"
        error={errors.name?.message}
        {...register('name')}
      />
      <AuthField
        id="signup-email"
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <AuthField
        id="signup-password"
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        error={errors.password?.message}
        {...register('password')}
      />
      <Button
        type="submit"
        size="lg"
        disabled={isSubmitting}
        className="mt-1 h-12 rounded-full text-base"
      >
        {isSubmitting ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  );
}
