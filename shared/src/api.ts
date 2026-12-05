import { z } from 'zod';

/** Machine-readable error codes sent in `error.code` (see docs/api.md). */
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_JSON'
  | 'BAD_REQUEST'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'EMAIL_TAKEN'
  | 'OUT_OF_STOCK'
  | 'CART_EMPTY'
  | 'PRODUCT_UNAVAILABLE'
  | 'PAYMENT_METHOD_UNAVAILABLE'
  | 'INVALID_STATUS_CHANGE'
  | 'STOCK_CHANGED'
  | 'SLUG_TAKEN'
  | 'SKU_TAKEN'
  | 'SIZE_TAKEN'
  | 'UPLOAD_FAILED'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

/** One field-level validation problem; `path` matches the form field name. */
export type FieldIssue = { path: string; message: string };

export type ApiSuccess<T> = { success: true; data: T };

export type ApiError = {
  success: false;
  error: {
    message: string;
    code: ErrorCode;
    details?: FieldIssue[];
    requestId: string;
  };
};

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

type PaginatedShape<T extends z.ZodType> = {
  items: z.ZodArray<T>;
  page: z.ZodNumber;
  pageSize: z.ZodNumber;
  total: z.ZodNumber;
};

/** Every list response puts pagination inside `data`: `{ items, page, pageSize, total }` (api.md). */
export function paginated<T extends z.ZodType>(itemSchema: T): z.ZodObject<PaginatedShape<T>> {
  return z.object({
    items: z.array(itemSchema),
    page: z.number().int().min(1),
    pageSize: z.number().int().min(1),
    total: z.number().int().min(0),
  });
}
