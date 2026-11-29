import { describe, expect, it, jest } from '@jest/globals';
import type { CookieOptions, Response } from 'express';

import type * as AuthCookieModule from './auth-cookie.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

type FakeResponse = {
  cookie: jest.Mock<(name: string, value: string, options: CookieOptions) => void>;
  clearCookie: jest.Mock<(name: string, options: CookieOptions) => void>;
};

function fakeResponse(): FakeResponse {
  return { cookie: jest.fn(), clearCookie: jest.fn() };
}

function asResponse(res: FakeResponse): Response {
  // A full Express Response is not needed: the helpers only call cookie() and clearCookie().
  return res as unknown as Response;
}

/** Loads a fresh auth-cookie.ts against a mocked env for the given NODE_ENV. */
async function importAuthCookie(
  nodeEnv: 'development' | 'production',
): Promise<typeof AuthCookieModule> {
  let loaded: typeof AuthCookieModule | undefined;
  await jest.isolateModulesAsync(async () => {
    jest.unstable_mockModule('../config/env.js', () => ({
      env: { NODE_ENV: nodeEnv, JWT_EXPIRES_IN: '7d' },
      durationToMs: (duration: string): number => (duration === '7d' ? SEVEN_DAYS_MS : NaN),
    }));
    loaded = await import('./auth-cookie.js');
  });
  if (!loaded) throw new Error('auth-cookie.js did not load');
  return loaded;
}

describe('setAuthCookie', () => {
  it('sets an httpOnly, lax, /api-scoped cookie that lives as long as the token', async () => {
    const { AUTH_COOKIE, setAuthCookie } = await importAuthCookie('development');
    const res = fakeResponse();

    setAuthCookie(asResponse(res), 'the-token');

    expect(res.cookie).toHaveBeenCalledWith(AUTH_COOKIE, 'the-token', {
      httpOnly: true,
      secure: false,
      sameSite: 'lax',
      path: '/api',
      maxAge: SEVEN_DAYS_MS,
    });
  });

  it('marks the cookie secure in production', async () => {
    const { setAuthCookie } = await importAuthCookie('production');
    const res = fakeResponse();

    setAuthCookie(asResponse(res), 'the-token');

    expect(res.cookie).toHaveBeenCalledWith(
      expect.any(String),
      'the-token',
      expect.objectContaining({ secure: true, httpOnly: true }),
    );
  });

  it('uses the auth_token cookie name', async () => {
    const { AUTH_COOKIE } = await importAuthCookie('development');
    expect(AUTH_COOKIE).toBe('auth_token');
  });
});

describe('clearAuthCookie', () => {
  it('clears the cookie with the same name, path and flags it was set with', async () => {
    const { AUTH_COOKIE, clearAuthCookie } = await importAuthCookie('production');
    const res = fakeResponse();

    clearAuthCookie(asResponse(res));

    expect(res.clearCookie).toHaveBeenCalledWith(AUTH_COOKIE, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/api',
    });
  });
});
