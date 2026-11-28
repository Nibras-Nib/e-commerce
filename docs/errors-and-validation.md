# JEWELT.shop Errors and Validation

Two rules shape this doc:

1. **All request input is validated with Zod at the route boundary**, before a controller runs, using schemas from `@ecommerce/shared`. The client validates its forms against the same schemas.
2. **All errors go through one Express error-handling middleware.** It logs full context on the server and sends the client only a safe message in the standard envelope from [api.md](api.md). Raw error messages and stack traces never reach the client.

## Validation

### Shared schemas

- Every request body, route param set and query string has a Zod schema in `shared/src/`, re-exported from `shared/src/index.ts`. Types are inferred with `z.infer`, never written by hand (see [coding-standards.md](coding-standards.md)).
- The **messages in the schema are user-facing**. Write them for a shopper ("Enter your phone number"), because they're shown next to the field as-is, on both client and server.
- Schemas describe **shape and format** (required, length, UUID, positive integer). Rules that need the database (is this email taken, is this in stock) belong in services and fail as `409`s, not validation errors.
- Use `z.object` (which strips unknown keys) so fields a client shouldn't send (`role`, `userId`, prices, totals) are silently dropped, never stored ([api.md](api.md)).
- Trim strings in the schema (`z.string().trim()`), so `"  "` fails a `min(1)` check on both sides.

```ts
// shared/src/order.ts
export const placeOrderBodySchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100),
  phone: z.string().trim().min(1, 'Enter your phone number'), // format rules TBD
  email: z.email('Enter a valid email').optional(),
  address: z.string().trim().min(1, 'Enter your shipping address').max(500),
  note: z.string().trim().max(500, 'Keep the note under 500 characters').optional(),
});
export type PlaceOrderBody = z.infer<typeof placeOrderBodySchema>;

export const idParamsSchema = z.object({ id: z.uuid('Invalid id') });
```

### The `validate` middleware

Routes attach `validate()` with the schemas for that endpoint. It runs **after** auth middleware and **before** the controller:

```ts
// server/src/routes/order-routes.ts
router.post(
  '/api/v1/orders',
  resolveCartOwner,
  orderRateLimit,
  validate({ body: placeOrderBodySchema }),
  orderController.placeOrder,
);
```

```ts
// server/src/middleware/validate.ts
type RequestSchemas = { body?: ZodType; params?: ZodType; query?: ZodType };

export function validate(schemas: RequestSchemas): RequestHandler {
  return function validateRequest(req: Request, _res: Response, next: NextFunction): void {
    const issues: FieldIssue[] = [];

    for (const part of ['params', 'query', 'body'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (!result.success) {
        issues.push(...toFieldIssues(result.error, part));
        continue;
      }
      // Express 5 makes req.query a getter, so define the parsed value on the request itself.
      Object.defineProperty(req, part, { value: result.data, writable: true, enumerable: true });
    }

    if (issues.length > 0) return next(new ValidationError(issues));
    next();
  };
}
```

- The controller receives **parsed, typed** data: defaults applied, strings trimmed, unknown keys removed. It never calls `.parse()` itself and never reads unvalidated input.
- Controllers type the request with Express's generics, from the same schemas: `Request<z.infer<typeof idParamsSchema>, unknown, PlaceOrderBody>`.
- All issues from params, query and body are collected into **one** response, so the client can mark every bad field at once.
- Endpoints with no input (e.g. `GET /api/v1/cart`) don't need `validate()`. Every endpoint that reads `req.body`, `req.params` or `req.query` does.

### Validation error response

A validation failure is a **`400`** with code `VALIDATION_ERROR` and one entry per problem:

```json
{
  "success": false,
  "error": {
    "message": "Please fix the highlighted fields.",
    "code": "VALIDATION_ERROR",
    "details": [
      { "path": "phone", "message": "Enter your phone number" },
      { "path": "address", "message": "Enter your shipping address" }
    ],
    "requestId": "b1f4…"
  }
}
```

- `path` is the field's path in the body, dot-joined for nested fields (`items.0.quantity`), matching the form field names on the client. Errors in params or query get a `params.` or `query.` prefix (`params.id`); those aren't form fields and are shown as a general error.
- `message` comes straight from the shared schema.
- The type is `FieldIssue = { path: string; message: string }` in `@ecommerce/shared`, part of the `ApiError` type in [api.md](api.md).

### On the client

- Forms validate with the **same shared schema** before submitting, so most mistakes are caught without a request. Form library: **React Hook Form** with `zodResolver` ([ui.md](ui.md)).
- The server validates anyway. Client checks are for the user's convenience; the server's checks are the ones that count.
- When the API returns `VALIDATION_ERROR`, map each `details[].path` to its field and show the `message` inline next to it. Show `error.message` at the top of the form, plus any detail whose path doesn't match a field.
- For any other error code, show `error.message` in a form-level or toast message. The client switches on `error.code`, never on message text.

## Errors

### Expected vs unexpected

| Kind           | Examples                                                    | Thrown as                                                | Client sees                                |
| -------------- | ----------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------ |
| **Expected**   | Validation failure, not found, out of stock, not signed in  | An `AppError` subclass, with a message written for users | That status, code and message              |
| **Unexpected** | A bug, a database outage, a `TypeError`, a library throwing | Anything else                                            | `500`, `INTERNAL_ERROR`, a generic message |

Only `AppError` messages are ever sent to the client, because they're written on purpose to be shown. Any other error's message might contain SQL, file paths, internal ids or customer data, so it's logged and replaced.

### Error classes

All live in `server/src/lib/errors.ts` and extend one base class (see [coding-standards.md](coding-standards.md)):

```ts
export class AppError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: ErrorCode, // union type from @ecommerce/shared
    options?: ErrorOptions, // { cause }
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
// Also: BadRequestError (400), UnauthorizedError (401), ForbiddenError (403),
// NotFoundError (404), ConflictError (409), RateLimitError (429)
```

Services throw these. Controllers don't catch them; Express 5 forwards rejected promises from async handlers to the error middleware on its own.

### Translating library errors

The error middleware turns well-known errors from libraries into `AppError`s before handling them:

| Source error                                         | Becomes                                                                                              |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Malformed JSON body (from `express.json()`)          | `400 INVALID_JSON`                                                                                   |
| Body over the size limit                             | `413 PAYLOAD_TOO_LARGE` (limit **TBD**)                                                              |
| Prisma `P2002` (unique constraint)                   | `409`, with a code for the specific field (e.g. `EMAIL_TAKEN`, `SKU_TAKEN`)                          |
| Prisma `P2025` (record not found)                    | `404 NOT_FOUND`                                                                                      |
| A Postgres `CHECK` violation (e.g. stock below zero) | `409 CONFLICT`. Normal code paths catch these cases first, so seeing one also means a bug to look at |
| No route matched                                     | `404 NOT_FOUND` (from a catch-all handler mounted after all routes)                                  |

Services that expect a specific conflict (like a duplicate email on signup) should catch it themselves and throw the precise `AppError`, rather than relying on the generic mapping.

### The error-handling middleware

Mounted **once**, after all routes, in `server/src/index.ts`. It's the only place that builds an error response.

```ts
// server/src/middleware/error-handler.ts
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const error = toAppError(err); // maps known library errors; returns null if unknown

  if (error) {
    if (error.status >= 500) logger.error({ err, ...requestContext(req) }, 'Server error');
    else logger.warn({ code: error.code, ...requestContext(req) }, error.message);

    res.status(error.status).json({
      success: false,
      error: {
        message: error.message,
        code: error.code,
        details: error instanceof ValidationError ? error.details : undefined,
        requestId: req.id,
      },
    });
    return;
  }

  logger.error({ err, ...requestContext(req) }, 'Unhandled error');
  res.status(500).json({
    success: false,
    error: {
      message: 'Something went wrong. Please try again.',
      code: 'INTERNAL_ERROR',
      requestId: req.id,
    },
  });
}
```

### Logging

- **The server log gets full context:** the error with its stack and `cause` chain, request id, method, route, user id or "guest", and the status code. Logger library: **TBD** ([coding-standards.md](coding-standards.md)).
- **Never log secrets or personal data:** passwords, password hashes, tokens, cookies, the `Authorization`/`Cookie` headers, or order contact details (name, phone, email, address). Log ids instead, and redact these fields in the logger config.
- Every request gets a **request id** (a UUID generated by a small middleware, or taken from a trusted proxy header). It's in every log line and in every error response as `error.requestId`, so a support agent can match a customer's error to the server log.
- Expected client errors (`4xx`) are logged at `warn` or lower without stack traces. `5xx` errors are logged at `error` with full detail.

### What never reaches the client

- Stack traces, in any environment, including development. Developers read them in the server log.
- The `message` of any error that isn't an `AppError`.
- Prisma, Postgres, or library error text, constraint names, table or column names, or SQL.
- Which part of a login was wrong (see [auth.md](auth.md)).
- Whether a record that belongs to someone else exists: that's a plain `404` ([database.md](database.md)).

### Process-level errors

- `unhandledRejection` and `uncaughtException` are logged with full detail, and the process exits with a non-zero code so the process manager restarts it cleanly. Continuing after an unknown failure risks running in a broken state.
- Process manager and restart policy: **TBD**.

## Not yet decided

- Logger library and log destination.
- JSON body size limit.
- Phone number format rules in the order schema.
- Client form library that maps `details` to fields.
