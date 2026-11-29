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
