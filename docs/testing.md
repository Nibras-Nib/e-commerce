# JEWELT.shop Testing

Two layers of tests, each with one tool and one job:

| Layer | Tool            | Covers                                     | Files                        | Runs                  |
| ----- | --------------- | ------------------------------------------ | ---------------------------- | --------------------- |
| Unit  | Jest + ts-jest  | Pure functions, services, Zod schemas      | `*.test.ts` next to the code | Locally and in CI     |
| E2E   | Playwright Test | Real user flows through client, API and DB | `*.spec.ts` under `e2e/`     | `run-qa-suite` and CI |

> **Status:** both runners are set up: Jest (`npm test`) and Playwright with Chromium (`npm run test:e2e`). There are no E2E specs yet, and the test database must be created once before the first E2E run (see [Test database](#test-database)). CI is not set up yet.

## The one rule: every test is independent

This applies to both layers and overrides convenience.

- **No shared state.** A test never relies on data, globals, mocks, cookies or browser storage left behind by another test. Whatever a test needs, it creates itself (in `beforeEach` or inside the test).
- **No order dependencies.** Any test must pass when run alone (`-t`, `--grep`, `.only`), in any order, and in parallel with the others.
- **Clean up or isolate.** Reset mocks between tests, and isolate database rows per test (see [Test database](#test-database)).
- **Unique data.** Generate unique emails, phone numbers and product slugs per test (e.g. with a random suffix), so parallel tests never collide on unique constraints.
- **No `describe`-level mutable variables** that one test writes and another reads. Constants are fine.

If a test only passes after another one, it is broken, even if CI is green.

## Unit tests (Jest)

### What to unit test

- **Pure functions**: money/cents math, order-number formatting, status-transition rules, helpers in `lib/`.
- **Services** (`server/src/services/`): business logic with the model layer mocked. Services are where the rules live (stock reservation, status transitions, password checks), so they get the most coverage.
- **Zod schemas** (`shared/src/`): valid input parses, each invalid case fails on the expected field. Test the boundaries (min/max length, phone format, empty strings, extra keys).

Don't unit test controllers, routes, Prisma itself or React components here. Controllers are thin by design ([`api.md`](api.md)) and are covered end to end.

### Location and naming

A test lives **next to the file it tests**, with the same name plus `.test.ts`:

```
server/src/services/auth-service.ts
server/src/services/auth-service.test.ts
shared/src/auth.ts
shared/src/auth.test.ts
```

Name `describe` after the unit and each `it` after the behavior, in plain words:

```ts
describe('loginBodySchema', () => {
  it('rejects an email without a domain', () => { ... });
});
```

### Running

```bash
npm test                                  # every unit test in shared and server
npm test -- server/src/services           # only tests under a path
npm test -- -t "loginBodySchema"          # only tests whose name matches
npm test -- --selectProjects server       # one workspace
npm run test:watch                        # re-run on change
```

How it is set up:

- `jest.config.js` at the root defines one Jest project per workspace (`shared`, `server`), each compiled with that workspace's own `tsconfig.json`. Jest, ts-jest and `@jest/globals` are root dev dependencies.
- Jest runs in **native ESM** mode (ts-jest's `createDefaultEsmPreset`), which needs Node's `--experimental-vm-modules` flag. The `test` script passes it, so always run tests through `npm test`, not bare `npx jest`.
- Relative imports keep their `.js` extension (`nodenext`); a `moduleNameMapper` maps them back to the `.ts` source. Shared code is imported from `@ecommerce/shared` (its built `dist/`, so run `npm run build -w @ecommerce/shared` after changing it).
- ts-jest only transpiles (the base tsconfig sets `isolatedModules`). Type errors in tests are caught by `npm run typecheck`, which covers test files. No `any`, no `@ts-ignore` ([`coding-standards.md`](coding-standards.md)).
- `*.test.ts` files never reach `dist/`: each workspace builds from `tsconfig.build.json`, which excludes them, while `tsconfig.json` (editor, typecheck, Jest) includes them.

Import test APIs explicitly; there are no Jest globals:

```ts
import { describe, expect, it, jest } from '@jest/globals';
```

### Mocking

- Services are tested with the model layer (`server/src/models/`) mocked, never against a real database. A unit test that needs PostgreSQL is an E2E test in the wrong place.
- Mock at the module boundary (`models/*`, `lib/jwt.ts`), not deep inside Prisma.
- In ESM, `jest.mock` is not hoisted. Register mocks with `jest.unstable_mockModule` **before** a dynamic `await import()` of the unit under test:

  ```ts
  const findUserById = jest.fn<(id: string) => Promise<AuthUser | null>>();
  jest.unstable_mockModule('../models/user-model.js', () => ({ findUserById /* ... */ }));

  const { getCurrentUser } = await import('./auth-service.js');
  ```

  Set each mock's behavior inside the test or `beforeEach`, never at module level.

- Reset mocks before every test (`clearMocks`/`restoreMocks` in the Jest config), so no mock state leaks between tests.
- Don't mock the unit under test or Zod.

## End-to-end tests (Playwright)

### What to E2E test

Real flows a customer or admin performs, through the browser against the running client, server and test database:

- Guest browses, adds to cart, submits the order form, sees the confirmation with an order number.
- Signup, login, logout, and order history for a signed-in customer.
- Guest cart merges into the user cart on login.
- Admin moves an order `PENDING` → `PROCESSING` → `SHIPPED` → `DELIVERED`, cancels one (stock restored) and marks a COD order paid.
- Access control: guests and customers get blocked from `/admin` and admin endpoints.

QA scenarios at the end of each plan in `plans/<branch>.md` (from the `plan-feature` skill) are the starting list of specs for that feature.

### Location and config

- Spec files are **committed** as `*.spec.ts` in `e2e/` at the repo root, grouped by area (`e2e/cart/checkout.spec.ts`, `e2e/admin/orders.spec.ts`).
- `playwright.config.ts` lives at the **project root**. It enables `fullyParallel` so order dependencies fail fast, runs Chromium only, and starts its own servers (`webServer`):
  - the API on **:4100** with the values from `server/.env.test` (`NODE_ENV=test`), via `tsx`;
  - the client on **:5174**, with Vite's `/api` proxy pointed at :4100 through `API_PROXY_TARGET`.

  These are never the dev ports (4000 / 5173), and `reuseExistingServer` is off, so a running `npm run dev` can't leak the dev database into a test.

- `e2e/setup/test-env.ts` loads `server/.env.test` and **refuses to run** if it's missing, if the database name doesn't end in `_test`, or if it's the same database as `server/.env`. `e2e/setup/global-setup.ts` then runs `prisma migrate deploy` against the test database before any spec.
- `e2e/tsconfig.json` type-checks specs and the config as part of `npm run typecheck`.

```bash
npm run test:e2e                       # whole suite (starts and stops both servers)
npm run test:e2e -- e2e/auth           # one area
npm run test:e2e:ui                    # Playwright's interactive UI mode
npm run test:e2e:report                # open the last HTML report
```

- Each test gets its own browser context (Playwright's default). Never share a logged-in page between tests. To skip the login UI, sign in through the API in a fixture and give each test its own session.
- Use role- and label-based locators (`getByRole`, `getByLabel`), not CSS classes, which change with styling.
- Reports, traces and screenshots (`playwright-report/`, `test-results/`) are gitignored.

### The `run-qa-suite` skill

E2E runs are driven by the `run-qa-suite` skill (`.claude/skills/run-qa-suite/`): it turns the QA scenarios in `plans/<branch>.md` into specs, applies migrations to the test database, runs the Playwright suite and reports each scenario as pass, fail, flaky or skipped. It never fixes app code or commits; on a failure it stops for a decision. Use it to QA a feature after `create-feature` (and `write-tests`) finish.

### CI

The E2E suite runs in CI on every PR, alongside type-check, lint, format check and unit tests ([`git-conventions.md`](git-conventions.md)). CI starts a throwaway PostgreSQL service, applies migrations with `prisma migrate deploy`, and runs the suite. A failing spec blocks the merge. Retries in CI are for flaky infrastructure, not for hiding flaky tests: a test that only passes on retry gets fixed.

## Test database

E2E tests run against a **separate test database, never dev or prod**.

- Its own database, named after the dev one plus `_test` (locally `jewelt_ecom_app_test`), with its own `DATABASE_URL` and `JWT_SECRET` in `server/.env.test`. That file is gitignored; `server/.env.test.example` is the committed template.
- Create the empty database once (pgAdmin, same owner role as the dev database, as in [`database-setup.md`](database-setup.md)). Tables are never created by hand.
- Schema comes from migrations only: global setup runs `prisma migrate deploy` on every E2E run, so it matches production, including hand-written CHECK constraints and partial indexes ([`database.md`](database.md)).
- Guard against accidents: `e2e/setup/test-env.ts` refuses to run unless the database name ends in `_test` and differs from the dev one. Never point `.env.test` at a dev or prod URL.
- Each test creates the rows it needs (users, products, variants with stock) through API calls or a seeding helper, with unique values. Don't depend on the dev seed script.
- Wiping data between runs is fine; wiping between tests in a way that breaks parallel tests is not. Prefer unique data per test over global truncation.

## Checklist before merging

- New pure function, service rule or schema has a `*.test.ts` next to it.
- New user-facing flow has a `*.spec.ts`, or an existing spec covers it.
- Every new test passes alone and with `--randomize`/parallel runs.
- No test touches the dev or prod database.
