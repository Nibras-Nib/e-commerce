import { MEDIA_MAX_BYTES } from '@ecommerce/shared';
import type { ApiError } from '@ecommerce/shared';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';

import {
  AppError,
  BadRequestError,
  FieldConflictError,
  NotFoundError,
  ValidationError,
} from '../lib/errors.js';

type HttpLibraryError = { type?: unknown; status?: unknown };

/** Maps known library errors to AppErrors. Returns null for anything unexpected. */
function toAppError(err: unknown): AppError | null {
  if (err instanceof AppError) return err;

  // Photo uploads (middleware/upload.ts)
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return new AppError(
        `The photo is too large. Upload one under ${MEDIA_MAX_BYTES / (1024 * 1024)} MB.`,
        413,
        'PAYLOAD_TOO_LARGE',
      );
    }
    return new ValidationError([{ path: 'file', message: 'Upload one photo in the file field' }]);
  }

  if (typeof err === 'object' && err !== null) {
    const { type, status } = err as HttpLibraryError;
    // body-parser (express.json) errors
    if (type === 'entity.parse.failed') {
      return new BadRequestError('The request body is not valid JSON.', 'INVALID_JSON');
    }
    if (type === 'entity.too.large' || status === 413) {
      return new AppError('The request body is too large.', 413, 'PAYLOAD_TOO_LARGE');
    }
  }
  return null;
}

/** Catch-all for unmatched routes, mounted after every router. */
export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError());
}

/** The only place that builds error responses. Never sends stack traces or library messages. */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const appError = toAppError(err);
  const context = `[${req.id}] ${req.method} ${req.originalUrl} user=${req.user?.id ?? 'guest'}`;

  if (appError) {
    if (appError.status >= 500) console.error(context, err);
    else console.warn(context, appError.status, appError.code);

    const body: ApiError = {
      success: false,
      error: {
        message: appError.message,
        code: appError.code,
        details:
          appError instanceof ValidationError || appError instanceof FieldConflictError
            ? appError.details
            : undefined,
        requestId: req.id,
      },
    };
    res.status(appError.status).json(body);
    return;
  }

  console.error(context, 'Unhandled error', err);
  const body: ApiError = {
    success: false,
    error: {
      message: 'Something went wrong. Please try again.',
      code: 'INTERNAL_ERROR',
      requestId: req.id,
    },
  };
  res.status(500).json(body);
}
