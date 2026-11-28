import type { CookieOptions, Response } from 'express';

import { durationToMs, env } from '../config/env.js';

export const AUTH_COOKIE = 'auth_token';

const baseOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api',
};

/** Stores the token in an httpOnly cookie; the client never sees it. */
export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE, token, { ...baseOptions, maxAge: durationToMs(env.JWT_EXPIRES_IN) });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE, baseOptions);
}
