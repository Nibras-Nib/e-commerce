import type { NextFunction, Request, Response } from 'express';

import { readGuestTokenHash } from '../lib/cart-token.js';
import { authenticate } from './require-auth.js';

/**
 * Identifies whose cart the request acts on: the signed-in user, else the guest cart cookie,
 * else nobody yet. A stale or invalid auth cookie counts as signed out, never as an error, so a
 * shopper with an expired login can keep using a guest cart (docs/auth.md).
 */
export async function resolveCartOwner(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const user = await authenticate(req);
  if (user) {
    req.user = user;
    req.cartOwner = { userId: user.id };
    next();
    return;
  }

  const guestTokenHash = readGuestTokenHash(req);
  if (guestTokenHash) req.cartOwner = { guestTokenHash };
  next();
}
