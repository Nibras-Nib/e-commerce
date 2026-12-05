import { placeOrderBodySchema } from '@ecommerce/shared';
import type { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';

import { RateLimitError, UnauthorizedError } from '../lib/errors.js';

function rateLimitHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new RateLimitError());
}

/**
 * Signup and login: 10 requests per 15 minutes per IP. In-memory store, which is
 * fine for a single server process; a shared store is needed once there are several.
 */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: rateLimitHandler,
});

/** POST /cart/items: 60 per 15 minutes per IP, so scripts can't mint guest carts in bulk. */
export const cartWriteRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: rateLimitHandler,
});

/** POST /orders: 10 per hour per IP. Fake COD orders cost support time and lock up stock. */
export const orderIpRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(new RateLimitError('Too many orders. Please try again later.')),
});

/**
 * POST /orders: 3 per hour per phone number. Runs after validate(), so req.body.phone is the
 * parsed, normalized number and "+880 1712…" and "01712…" share one budget.
 */
export const orderPhoneRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator(req: Request): string {
    const { phone } = placeOrderBodySchema.pick({ phone: true }).parse(req.body);
    return `phone:${phone}`;
  },
  handler: (_req, _res, next) =>
    next(new RateLimitError('Too many orders for this phone number. Please try again later.')),
});

/**
 * Admin photo uploads: 60 per 15 minutes per admin. Each upload holds up to 8 MB in memory and
 * uses Cloudinary quota, so even a trusted account gets a ceiling. Runs after requireAuth.
 */
export const adminUploadRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator(req: Request): string {
    if (!req.user) throw new UnauthorizedError();
    return `admin-upload:${req.user.id}`;
  },
  handler: (_req, _res, next) =>
    next(new RateLimitError('Too many uploads. Please wait a few minutes and try again.')),
});
