import { createHash, randomBytes } from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';

import { env } from '../config/env.js';
import { readCookie } from './cookies.js';

/** The guest cart cookie. A random lookup key only: it carries no data (docs/auth.md). */
export const CART_COOKIE = 'cart_token';

// A session cookie (no maxAge): the guest cart lasts until the browser closes.
const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api',
};

/** 32 random bytes, base64url. Only its hash is ever stored. */
export function createGuestToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashGuestToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** The hash of the request's cart cookie, or undefined when there is none. */
export function readGuestTokenHash(req: Request): string | undefined {
  const token = readCookie(req, CART_COOKIE);
  return token ? hashGuestToken(token) : undefined;
}

export function setCartCookie(res: Response, token: string): void {
  res.cookie(CART_COOKIE, token, cookieOptions);
}

export function clearCartCookie(res: Response): void {
  res.clearCookie(CART_COOKIE, cookieOptions);
}
