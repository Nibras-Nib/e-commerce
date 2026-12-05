import type { NextFunction, Request, Response } from 'express';

import { AUTH_COOKIE } from '../lib/auth-cookie.js';
import { readCookie } from '../lib/cookies.js';
import { UnauthorizedError } from '../lib/errors.js';
import { verifyAuthToken } from '../lib/jwt.js';
import { findUserAuthState } from '../models/user-model.js';

type AuthenticatedUser = NonNullable<Request['user']>;

/**
 * Verifies the auth cookie, loads the user and checks the token version. Returns null for a
 * missing, invalid, expired or revoked token. The role comes from the database, never the token.
 */
export async function authenticate(req: Request): Promise<AuthenticatedUser | null> {
  const token = readCookie(req, AUTH_COOKIE);
  if (!token) return null;

  const payload = await verifyAuthToken(token);
  if (!payload) return null;

  const user = await findUserAuthState(payload.sub);
  if (!user || user.tokenVersion !== payload.ver) return null;

  return { id: user.id, role: user.role };
}

/** 401 unless the request carries a valid auth cookie; sets req.user. */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const user = await authenticate(req);
  if (!user) throw new UnauthorizedError();
  req.user = user;
  next();
}
