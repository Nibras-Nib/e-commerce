import type { LoginBody, SignupBody } from '@ecommerce/shared';
import type { Request, Response } from 'express';

import { clearAuthCookie, setAuthCookie } from '../lib/auth-cookie.js';
import { clearCartCookie, readGuestTokenHash } from '../lib/cart-token.js';
import { UnauthorizedError } from '../lib/errors.js';
import { sendSuccess } from '../lib/respond.js';
import { getCurrentUser, login, signup } from '../services/auth-service.js';

type NoParams = Record<string, never>;

export async function signupHandler(
  req: Request<NoParams, unknown, SignupBody>,
  res: Response,
): Promise<void> {
  const guestTokenHash = readGuestTokenHash(req);
  const { user, token } = await signup(req.body, guestTokenHash);
  setAuthCookie(res, token);
  // The guest cart now lives in the account cart.
  if (guestTokenHash) clearCartCookie(res);
  sendSuccess(res, 201, user);
}

export async function loginHandler(
  req: Request<NoParams, unknown, LoginBody>,
  res: Response,
): Promise<void> {
  const guestTokenHash = readGuestTokenHash(req);
  const { user, token } = await login(req.body, guestTokenHash);
  setAuthCookie(res, token);
  // The guest cart now lives in the account cart.
  if (guestTokenHash) clearCartCookie(res);
  sendSuccess(res, 200, user);
}

export function logoutHandler(_req: Request, res: Response): void {
  clearAuthCookie(res);
  sendSuccess(res, 200, null);
}

export async function meHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const user = await getCurrentUser(req.user.id);
  sendSuccess(res, 200, user);
}
