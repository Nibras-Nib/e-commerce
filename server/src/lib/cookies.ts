import type { Request } from 'express';

/** A non-empty string cookie, or undefined. cookie-parser types cookies as `any`, so narrow here. */
export function readCookie(req: Request, name: string): string | undefined {
  const value: unknown = req.cookies?.[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}
