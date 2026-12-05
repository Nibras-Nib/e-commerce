import type { ErrorCode, FieldIssue } from '@ecommerce/shared';

/** An expected error whose message is written for users and safe to send to the client. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: ErrorCode,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(readonly details: FieldIssue[]) {
    super('Please fix the highlighted fields.', 400, 'VALIDATION_ERROR');
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'The request could not be processed.', code: ErrorCode = 'BAD_REQUEST') {
    super(message, 400, code);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Please sign in to continue.') {
    super(message, 401, 'UNAUTHENTICATED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have access to this.') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found.') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class ConflictError extends AppError {
  constructor(message: string, code: ErrorCode = 'CONFLICT', options?: ErrorOptions) {
    super(message, 409, code, options);
  }
}

/** A 409 tied to form fields (a slug or SKU already in use), so the form can show it inline. */
export class FieldConflictError extends AppError {
  constructor(
    message: string,
    code: ErrorCode,
    readonly details: FieldIssue[],
  ) {
    super(message, 409, code);
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor() {
    super('Send the request body as JSON.', 415, 'UNSUPPORTED_MEDIA_TYPE');
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Too many attempts. Please wait a few minutes and try again.') {
    super(message, 429, 'RATE_LIMITED');
  }
}
