import type { NextFunction, Request, Response } from 'express';

import { UnsupportedMediaTypeError } from '../lib/errors.js';

const METHODS_WITH_BODY = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/**
 * The one route that takes a file: an admin photo upload. It still needs the SameSite=Lax auth
 * cookie and the admin role, which a cross-site form can't supply (docs/security.md).
 */
const MULTIPART_ROUTE = /^\/api\/v1\/admin\/products\/[0-9a-f-]{36}\/media\/?$/i;

function isAllowedMultipart(req: Request): boolean {
  return (
    req.method === 'POST' &&
    MULTIPART_ROUTE.test(req.path) &&
    typeof req.is('multipart/form-data') === 'string'
  );
}

/**
 * Rejects bodies that aren't JSON with 415. Plain HTML forms can't send JSON,
 * so this is also part of the CSRF protection (docs/auth.md). The only exception is the admin
 * photo upload, which is multipart.
 */
export function requireJson(req: Request, _res: Response, next: NextFunction): void {
  const hasBody =
    Number(req.headers['content-length'] ?? 0) > 0 || req.headers['transfer-encoding'];
  if (
    METHODS_WITH_BODY.has(req.method) &&
    hasBody &&
    !req.is('application/json') &&
    !isAllowedMultipart(req)
  ) {
    next(new UnsupportedMediaTypeError());
    return;
  }
  next();
}
