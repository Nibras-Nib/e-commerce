# JEWELT.shop Coding Standards

These rules apply to every workspace: `client/`, `server/` and `shared/`. Where a tool enforces a rule, the tool wins; where none does, follow this doc and catch it in review.

## Tooling

| Tool       | Config                                            | Command                                   |
| ---------- | ------------------------------------------------- | ----------------------------------------- |
| TypeScript | `tsconfig.base.json` (extended by each workspace) | `npm run typecheck`                       |
| ESLint     | `eslint.config.js` (one flat config at the root)  | `npm run lint` / `npm run lint:fix`       |
| Prettier   | `.prettierrc.json`                                | `npm run format` / `npm run format:check` |

All three must pass before code is merged. Don't disable a rule for a whole file to get past it.

## TypeScript

**Strict mode is on everywhere.** `tsconfig.base.json` sets `strict: true` plus:

- `noUncheckedIndexedAccess`: `array[i]` and `record[key]` are `T | undefined`. Check before use.
- `noUnusedLocals`, `noUnusedParameters`: prefix an intentionally unused parameter with `_` (`_req`), which ESLint also accepts.
- `verbatimModuleSyntax`: type-only imports must use `import type` (ESLint's `consistent-type-imports` enforces this).
- `noFallthroughCasesInSwitch`.

Never weaken these in a workspace tsconfig.

### No `any`

- `any` is not allowed (`@typescript-eslint/no-explicit-any`). Use a real type, a generic, or `unknown` and narrow it.
- Data from outside the program (request bodies, API responses, `JSON.parse`, env vars) is `unknown` until a Zod schema parses it.

```ts
// Bad
function handle(body: any) {
  return body.email;
}

// Good
function handle(body: unknown): string {
  return loginSchema.parse(body).email;
}
```

### Suppressing type errors

- `@ts-ignore` is **banned** (ESLint `ban-ts-comment`), even with a comment, because it keeps silencing the line after the real problem is fixed.
- If a suppression is truly unavoidable (usually a wrong third-party type), use `@ts-expect-error` **with a comment explaining why**. It fails once the error goes away, so it can't go stale.
- Avoid the non-null assertion `!` and `as` casts for the same reason: they tell the compiler to stop checking. Narrow with a check instead. If a cast is genuinely needed, add a comment.

```ts
// @ts-expect-error: library types omit `timeout`, which the runtime accepts (lib v2.1)
client.connect({ timeout: 5000 });
```

### Types

- Prefer `type` aliases for object shapes and unions; use `interface` only when declaration merging is needed (e.g. augmenting Express's `Request`).
- Name types in PascalCase (`Product`, `PlaceOrderInput`). No `I` prefix.
- Model fixed sets of values as string literal unions or Zod enums, not TypeScript `enum`.

## Shared types live in `shared/`

- A type used by both client and server (request bodies, response shapes, enums like `Role` and `OrderStatus`, the API envelope) is defined **once** in `shared/src/`, usually as a Zod schema with its type inferred by `z.infer`, and re-exported from `shared/src/index.ts`.
- Client and server **import** it from `@ecommerce/shared`. Never copy a shared type into a workspace, and never hand-write a type that a schema already describes.
- Types used by only one side stay in that workspace (e.g. Express request augmentation on the server, component props on the client).
- Prisma's generated types stay on the server. Map database rows to shared response types in the service or model layer; don't send Prisma types to the client.

```ts
// shared/src/order.ts
export const placeOrderSchema = z.object({
  name: z.string().trim().min(1),
  phone: z.string().trim().min(1),
  email: z.email().optional(),
  address: z.string().trim().min(1),
  note: z.string().trim().max(500).optional(),
});
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
```

## Functions

- **Named functions are function declarations** with typed parameters and an explicit return type.
- Arrow functions are fine for inline callbacks (`items.map((item) => item.id)`) and short handlers passed as props, where the type is inferred from the context.
- React components follow the same rule: `export function ProductCard(props: ProductCardProps): JSX.Element`.
- Express middleware and handlers are declarations too, typed with Express's `Request`, `Response` and `NextFunction`.

```ts
// Bad
export const getCartTotal = (items) => items.reduce(...);

// Good
export function getCartTotal(items: CartLine[]): number {
  return items.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'ADMIN') return next(new ForbiddenError());
  next();
}
```

## Async code

- Use `async`/`await`. Never `.then()` / `.catch()` chains.
- Every promise is awaited, returned, or deliberately run in parallel with `Promise.all`. No floating promises.
- Run independent work in parallel with `Promise.all`, not one `await` after another.
- In Express 5, a rejected promise in an async handler goes to the error middleware automatically. Don't wrap handlers in `try/catch` just to call `next(err)`.
- Catch an error only where you can handle it (retry, fallback, translate it into a domain error). Never swallow it with an empty `catch`.

```ts
// Bad
fetchCart()
  .then((cart) => setCart(cart))
  .catch(console.error);

// Good
const [cart, user] = await Promise.all([fetchCart(), fetchMe()]);
```

## Errors

- Throw `Error` objects (or subclasses), **never strings or plain objects**. Only `Error`s carry a stack trace and work with `instanceof`.
- The server has typed error classes (`NotFoundError`, `ConflictError`, `ForbiddenError`, …) extending one base `AppError` that carries an HTTP status and an error code. The error middleware turns them into the response envelope in [api.md](api.md).
- In `catch`, the error is `unknown`. Narrow it (`err instanceof AppError`) before reading properties.
- Wrap a lower-level error with `cause` instead of losing it: `throw new AppError('Failed to place order', { cause: err })`.

```ts
// Bad
throw 'Out of stock';

// Good
throw new ConflictError('Not enough stock for Gold hoop earrings', 'OUT_OF_STOCK');
```

## Imports

Group imports in this order, with a blank line between groups:

1. **External packages** (`react`, `express`, `zod`, `@ecommerce/shared`)
2. **Internal aliases** (`@/components/...`, `@/features/...`; client only)
3. **Relative imports** (`./`, `../`)

```tsx
import { useState } from 'react';
import type { Product } from '@ecommerce/shared';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { formatPrice } from './format-price';
```

- `import type` for anything used only as a type.
- No ESLint rule enforces this order yet. Adding an import-sorting plugin: **TBD**.
- Server relative imports need the `.js` extension (`nodenext` resolution): `import { prisma } from '../lib/prisma.js'`.
- Client code imports from `@/` instead of long `../../` chains.

## Formatting

Prettier owns formatting. Don't format by hand or argue style in review.

- Single quotes, semicolons, trailing commas, 2-space indent, 100-character lines, LF line endings.
- Tailwind classes are sorted automatically, including inside `cn()` and `cva()`.
- `eslint-config-prettier` turns off ESLint rules that would conflict with Prettier.

## Naming

Follows [architecture.md](architecture.md): kebab-case file names, PascalCase components and types, camelCase variables and functions. In addition:

- Booleans read as questions: `isActive`, `hasStock`, `canCheckout`.
- Constants that are true configuration values: `UPPER_SNAKE_CASE` (`AUTH_COOKIE`).
- Money variables end in `Cents` (`totalCents`), matching [database.md](database.md).

## General

- No `console.log` left in committed code. The server uses a proper logger (library **TBD**) and never logs passwords, tokens or customer contact details.
- No commented-out code; git keeps history.
- Prefer small, single-purpose functions. Follow the layer rules in [architecture.md](architecture.md) (thin controllers, logic in services).
- Tests: **TBD** (no test runner is configured yet).
