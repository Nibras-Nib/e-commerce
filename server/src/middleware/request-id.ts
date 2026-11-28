import { randomUUID } from 'node:crypto';

import type { NextFunction, Request, Response } from 'express';

/** Gives every request an id that appears in logs and in error responses. */
export function requestId(req: Request, res: Response, next: NextFunction): void {
  req.id = randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
}
