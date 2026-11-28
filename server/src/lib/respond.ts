import type { ApiSuccess } from '@ecommerce/shared';
import type { Response } from 'express';

/** Sends a success response in the standard `{ success: true, data }` envelope. */
export function sendSuccess<T>(res: Response, status: number, data: T): void {
  const body: ApiSuccess<T> = { success: true, data };
  res.status(status).json(body);
}
