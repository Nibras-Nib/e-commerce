import type { NextFunction, Request, Response } from 'express';

import { AUTH_COOKIE } from '../lib/auth-cookie.js';
import { readCookie } from '../lib/cookies.js';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';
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

/**
 * 403 unless the signed-in user is an admin. Runs after requireAuth; the role was just read from
 * the database, so a removed admin loses access on their next request (docs/auth.md).
 */
export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) throw new UnauthorizedError();
  if (req.user.role !== 'ADMIN') throw new ForbiddenError();
  next();
}
