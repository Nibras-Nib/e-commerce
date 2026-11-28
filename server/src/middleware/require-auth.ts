import type { NextFunction, Request, Response } from 'express';

import { AUTH_COOKIE } from '../lib/auth-cookie.js';
import { UnauthorizedError } from '../lib/errors.js';
import { verifyAuthToken } from '../lib/jwt.js';
import { findUserAuthState } from '../models/user-model.js';

function readCookie(req: Request, name: string): string | undefined {
  // cookie-parser types cookies as `any`; treat the value as unknown and narrow it.
  const value: unknown = req.cookies?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

/**
 * Verifies the auth cookie, loads the user and checks the token version.
 * The role comes from the database on every request, never from the token.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = readCookie(req, AUTH_COOKIE);
  if (!token) throw new UnauthorizedError();

  const payload = await verifyAuthToken(token);
  if (!payload) throw new UnauthorizedError();

  const user = await findUserAuthState(payload.sub);
  if (!user || user.tokenVersion !== payload.ver) throw new UnauthorizedError();

  req.user = { id: user.id, role: user.role };
  next();
}
