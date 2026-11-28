import type { AuthUser, LoginBody, SignupBody } from '@ecommerce/shared';

import { apiFetch } from '@/lib/api-client';

export async function signup(body: SignupBody): Promise<AuthUser> {
  return apiFetch<AuthUser>('/auth/signup', { method: 'POST', body });
}

export async function login(body: LoginBody): Promise<AuthUser> {
  return apiFetch<AuthUser>('/auth/login', { method: 'POST', body });
}

export async function logout(): Promise<void> {
  await apiFetch<null>('/auth/logout', { method: 'POST' });
}

export async function getMe(): Promise<AuthUser> {
  return apiFetch<AuthUser>('/auth/me');
}
