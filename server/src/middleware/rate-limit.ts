import type { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';

import { RateLimitError } from '../lib/errors.js';

/**
 * Signup and login: 10 requests per 15 minutes per IP. In-memory store, which is
 * fine for a single server process; a shared store is needed once there are several.
 */
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler(_req: Request, _res: Response, next: NextFunction): void {
    next(new RateLimitError());
  },
});
