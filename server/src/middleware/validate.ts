import type { FieldIssue } from '@ecommerce/shared';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodError, ZodType } from 'zod';

import { ValidationError } from '../lib/errors.js';

type RequestSchemas = { body?: ZodType; params?: ZodType; query?: ZodType };
type RequestPart = keyof RequestSchemas;

function toFieldIssues(error: ZodError, part: RequestPart): FieldIssue[] {
  return error.issues.map((issue) => {
    const path = issue.path.map(String).join('.');
    // Body paths match form field names; params/query get a prefix (docs/errors-and-validation.md).
    const fullPath = part === 'body' ? path : [part, path].filter(Boolean).join('.');
    return { path: fullPath, message: issue.message };
  });
}

/** Validates params, query and body against shared Zod schemas, replacing them with parsed data. */
export function validate(schemas: RequestSchemas): RequestHandler {
  return function validateRequest(req: Request, _res: Response, next: NextFunction): void {
    const issues: FieldIssue[] = [];

    for (const part of ['params', 'query', 'body'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        issues.push(...toFieldIssues(result.error, part));
        continue;
      }
      // Express 5 makes req.query a getter, so define the parsed value on the request itself.
      Object.defineProperty(req, part, { value: result.data, writable: true, enumerable: true });
    }

    if (issues.length > 0) {
      next(new ValidationError(issues));
      return;
    }
    next();
  };
}
