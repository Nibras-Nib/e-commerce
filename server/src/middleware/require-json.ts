import type { NextFunction, Request, Response } from 'express';

import { UnsupportedMediaTypeError } from '../lib/errors.js';

const METHODS_WITH_BODY = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/**
 * Rejects bodies that aren't JSON with 415. Plain HTML forms can't send JSON,
 * so this is also part of the CSRF protection (docs/auth.md).
 */
export function requireJson(req: Request, _res: Response, next: NextFunction): void {
  const hasBody =
    Number(req.headers['content-length'] ?? 0) > 0 || req.headers['transfer-encoding'];
  if (METHODS_WITH_BODY.has(req.method) && hasBody && !req.is('application/json')) {
    next(new UnsupportedMediaTypeError());
    return;
  }
  next();
}
