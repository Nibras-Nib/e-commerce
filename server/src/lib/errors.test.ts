import { describe, expect, it } from '@jest/globals';

import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
  UnsupportedMediaTypeError,
  ValidationError,
} from './errors.js';

describe('AppError subclasses', () => {
  it.each([
    [new BadRequestError(), 400, 'BAD_REQUEST', 'BadRequestError'],
    [new UnauthorizedError(), 401, 'UNAUTHENTICATED', 'UnauthorizedError'],
    [new ForbiddenError(), 403, 'FORBIDDEN', 'ForbiddenError'],
    [new NotFoundError(), 404, 'NOT_FOUND', 'NotFoundError'],
    [new ConflictError('Already exists.'), 409, 'CONFLICT', 'ConflictError'],
    [new UnsupportedMediaTypeError(), 415, 'UNSUPPORTED_MEDIA_TYPE', 'UnsupportedMediaTypeError'],
    [new RateLimitError(), 429, 'RATE_LIMITED', 'RateLimitError'],
  ])('%s carries status %i, code %s and its class name', (error, status, code, name) => {
    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(status);
    expect(error.code).toBe(code);
    expect(error.name).toBe(name);
    expect(error.message.length).toBeGreaterThan(0);
    expect(error.stack).toBeDefined();
  });

  it('uses a sign-in prompt as the default 401 message', () => {
    expect(new UnauthorizedError().message).toBe('Please sign in to continue.');
  });

  it('accepts a custom message and code', () => {
    const error = new BadRequestError('The request body is not valid JSON.', 'INVALID_JSON');
    expect(error.message).toBe('The request body is not valid JSON.');
    expect(error.code).toBe('INVALID_JSON');
    expect(error.status).toBe(400);
  });

  it('lets a conflict carry a specific code and keep the original error as its cause', () => {
    const cause = new Error('unique violation');
    const error = new ConflictError('Email taken.', 'EMAIL_TAKEN', { cause });

    expect(error.code).toBe('EMAIL_TAKEN');
    expect(error.status).toBe(409);
    expect(error.cause).toBe(cause);
  });
});

describe('ValidationError', () => {
  it('is a 400 VALIDATION_ERROR with per-field details', () => {
    const details = [
      { path: 'email', message: 'Enter a valid email' },
      { path: 'password', message: 'Use at least 8 characters' },
    ];
    const error = new ValidationError(details);

    expect(error).toBeInstanceOf(AppError);
    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toBe('Please fix the highlighted fields.');
    expect(error.details).toEqual(details);
  });
});
