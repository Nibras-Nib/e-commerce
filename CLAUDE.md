# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Environment

- **Node >= 22.12 is required.** `.nvmrc` pins 22.18.0, and the machine uses nvm-windows. If `node -v` shows 16.x, run `nvm use 22.18.0` first. Vite 8, ESLint 10 and Tailwind v4 do not run on old Node.
- Windows machine. Use forward slashes in shell commands.

## Commands

Run everything from the repo root. This is an npm workspaces monorepo with a single root `package-lock.json`, so never run `npm install` inside a workspace folder.

```bash
npm run dev          # builds shared, then runs shared (tsc watch), server (:4000) and client (:5173) together
npm run build        # shared -> server -> client (order matters)
npm run typecheck    # builds shared first, then type-checks every workspace
npm run lint         # ESLint across the whole repo (lint:fix to autofix)
npm run format       # Prettier (format:check for CI)
```

- One workspace: `npm run <script> -w @ecommerce/server` (likewise `@ecommerce/client` or `@ecommerce/shared`).
- Add a dependency: `npm i <pkg> -w @ecommerce/<name>`, or `npm i -D <pkg>` at the root for repo-wide tooling.
- Add a shadcn component: `cd client && npx shadcn@latest add <component>`.
- Unit tests: `npm test` (Jest + ts-jest in native ESM, config in root `jest.config.js`; `npm run test:watch` to watch). Conventions in `docs/testing.md`. E2E: `npm run test:e2e` (Playwright, root `playwright.config.ts`, specs in `e2e/`). It starts its own API on :4100 and client on :5174 against the test database in `server/.env.test`, and refuses to run unless that database name ends in `_test`.
- Each of `shared/` and `server/` builds from `tsconfig.build.json` (excludes `*.test.ts`); `tsconfig.json` includes tests for the editor, typecheck and Jest.

## Architecture

Three workspaces, all ESM (`"type": "module"`):

- **`shared/` (`@ecommerce/shared`)**: Zod schemas and inferred types used by both client and server. Both consume the **compiled `dist/`** output (`exports` points there), not the source. A change to shared therefore needs `tsc` to rebuild before the others see it. `npm run dev` runs it in watch mode, and `build`/`typecheck` build it first. Re-export every module from `shared/src/index.ts`.
- **`server/` (`@ecommerce/server`)**: Express 5 REST API under `/api/v1` (conventions in `docs/api.md`), with Prisma ORM over PostgreSQL, `cors`, `helmet` and `zod`. The Prisma schema and migrations live in `server/prisma/`, and all queries go through the single cached client in `server/src/lib/prisma.ts` (see `docs/database.md`). Module resolution is `nodenext`, so **relative imports need `.js` extensions**. Dev runs through `tsx watch`, and production runs `tsc` output from `dist/`. Env vars are loaded with Node's `--env-file-if-exists=.env` (no dotenv). Keys are listed in `server/.env.example`: `PORT`, `CLIENT_URL`, `DATABASE_URL`, `JWT_*`. Its tsconfig has a project reference to `../shared/tsconfig.build.json`.
- **`client/` (`@ecommerce/client`)**: React 19, Vite 8, Tailwind CSS v4 and shadcn/ui (`radix-nova` style, Lucide icons, Geist font).
  - Tailwind v4 has no `tailwind.config`. The theme and CSS variables live in `client/src/index.css`, via the `@tailwindcss/vite` plugin.
  - The `@/` alias maps to `client/src/` and is defined in both `vite.config.ts` and the tsconfigs. Configure shadcn paths in `components.json`.
  - `cn()` comes from the `cn` package (shadcn's replacement for clsx + tailwind-merge) and is re-exported from `@/lib/utils`.
  - In dev, Vite proxies `/api` to `http://localhost:4000`. Only `VITE_`-prefixed env vars reach the browser (see `client/.env.example`).

## Business flow

- Guests can add to cart **without logging in** (anonymous cart via an httpOnly session cookie). Accounts are optional and add order history.
- Payment is **cash on delivery only** for now; SSLCommerz is planned, not built (`docs/payments.md`). The cart page has an order form (name, phone, optional email, address, note). Submitting it creates a `PENDING` order with a unique order ID (`orderNumber`) and reserves stock. The support team calls the customer, then moves the order `PENDING` → `PROCESSING` → `SHIPPED` → `DELIVERED` (or `CANCELLED`, which restores stock). Payment status is a separate field: an admin marks a COD order paid after delivery. `PAID` as an order status is reserved for future SSLCommerz orders, set only by a verified IPN.
- Guests **cannot view or track past orders** (no lookup by phone, email or order ID). Only signed-in customers have an order history.
- Details are in `docs/database.md`, `docs/auth.md` and `docs/ui.md`.

## Tooling notes

- **TypeScript is pinned to 6.0.x.** typescript-eslint supports only `<6.1`, so don't upgrade to TS 7. `baseUrl` is deprecated in TS 6: use `paths` without it.
- `tsconfig.base.json` holds the strict settings every workspace extends. They include `noUncheckedIndexedAccess`, `verbatimModuleSyntax` and `noUnusedLocals/Parameters`, so type-only imports must use `import type`. ESLint also enforces this through `consistent-type-imports`.
- One flat ESLint config lives at the root (`eslint.config.js`): Node globals for server/shared, React hooks and react-refresh rules for client. react-refresh is off for `client/src/components/ui/**`. `eslint-config-prettier` comes last.
- Prettier settings: single quotes, semicolons, trailing commas, 100-char lines, LF line endings, and Tailwind class sorting (which also covers classes inside `cn`/`cva` calls).

## Live Docs (Context7)

- Before writing code that uses Express, Mongoose, React, Prisma or any other third-party library or framework, pull its current docs through Context7 first (resolve the library ID, then fetch the docs for the topic at hand).
- Do not rely on training data for API signatures, config options or version-specific behavior. Match the docs to the versions in the relevant `package.json`. This repo runs on recent majors (Express 5, React 19, Vite 8, Tailwind v4, ESLint 10, TS 6), where older patterns often break.
- If Context7 has no entry for a library, say so before proceeding, and state that the code that follows is based on training data.

## Doc Convention

- Project documentation lives in `docs/` as Markdown files with kebab-case names.
- Whenever you create a new file in `docs/`, add it to **Project Docs** below in the same change: one line saying what it covers and when to read it.
- When you rename or delete a doc, update or remove its entry too.

### Project Docs

- [`docs/architecture.md`](docs/architecture.md): system overview of JEWELT.shop, covering client/server/shared boundaries, the request flow, server layers (routes, controllers, services, models, middleware), client folders (pages, features, ui) and naming conventions. Read it before adding a feature, creating new files or folders, or deciding where code belongs.
- [`docs/coding-standards.md`](docs/coding-standards.md): TypeScript strict-mode rules, no `any` and no `@ts-ignore` (use `@ts-expect-error` with a reason), shared types defined once in `shared/`, function declarations with typed params and return types, async/await only, throwing real `Error` subclasses, import order, formatting and naming. Read it before writing or reviewing any code.
- [`docs/database.md`](docs/database.md): PostgreSQL + Prisma setup, covering the cached PrismaClient, ordering flow (guest carts, order form, support-call confirmation), data model (users, products, variants, guest/user carts, orders), order status transitions and guest cart merge, money-as-cents and snapshot rules, hand-written CHECK constraints and partial indexes, indexing, ownership-scoped queries, admin gating, the checkout transaction, migrations/seeding and optional Row-Level Security. Read it before changing the schema, writing a migration, or writing any query that touches carts, orders or stock.
- [`docs/cloudinary.md`](docs/cloudinary.md): product photos in Cloudinary, covering finding the cloud name, API key and secret, dynamic folders and `asset_folder`, the server env vars, how a photo goes browser → multer → Cloudinary SDK, the server checks, the `Category` and `ProductMedia` schema with its CHECK constraints and hand-edited migration, and what's left (videos, transformed URLs, category management). Read it before touching product photos, categories, or anything that uses Cloudinary.
- [`docs/database-setup.md`](docs/database-setup.md): step-by-step first-time connection to a local PostgreSQL database, covering creating the role and database in pgAdmin, `server/.env` and `DATABASE_URL`, installing Prisma 7 with `@prisma/adapter-pg`, `prisma.config.ts` (env loaded without dotenv), the generator, the cached client in `src/lib/prisma.ts`, the first migration and common connection errors. Read it when setting up the database on a new machine or debugging a connection.
- [`docs/prisma-guide.md`](docs/prisma-guide.md): beginner's Prisma 7 guide written in Bangla, covering the schema → format → migrate dev → generate workflow, which CLI command to use when (and which never to use), writing models, fields, attributes, relations and enums to project conventions, `--create-only` migrations for hand-written SQL, reset/deploy/seed/studio, querying from `src/models/` through `lib/prisma.ts`, and common errors. Read it when you're new to Prisma or need the day-to-day schema and migration workflow.
- [`docs/auth.md`](docs/auth.md): JWT auth and guest carts, covering the httpOnly auth cookie, the guest cart cookie and `resolveCartOwner`, guest orders and order-form rate limiting, token payload and revocation via `tokenVersion`, bcrypt password rules, signup/login/logout/me endpoints, `requireAuth`/`requireAdmin` middleware and status codes, route protection, client-side role checks (display only) and CSRF/CORS/XSS protections. Read it before touching login, signup, middleware, protected routes or anything that reads the current user or role.
- [`docs/admin.md`](docs/admin.md): the admin area, covering the server gate (`/api/v1/admin/*` behind `requireAuth` + `requireAdmin`) vs the display-only client gate, the `/admin` route group, product management (archive instead of delete, safe per-size stock updates), order management (status transitions, marking COD paid), store stats definitions, and why admins never see card data. Read it before building or changing any admin screen or admin endpoint.
- [`docs/api.md`](docs/api.md): REST API under `/api/v1`, covering resource and method conventions, the `{ success, data | error }` response envelope, status and error codes, thin controllers and the error middleware, access levels (public, cart owner, customer, admin) and every endpoint for auth, products, cart, orders and admin. Read it before adding or changing an endpoint, a response shape or an error code, or calling the API from the client.
- [`docs/errors-and-validation.md`](docs/errors-and-validation.md): Zod validation at the route boundary with the `validate()` middleware and shared schemas, the `400 VALIDATION_ERROR` format with per-field `details`, `AppError` classes, mapping library and Prisma errors, the single error-handling middleware, logging with request ids, and what must never reach the client. Read it before adding an endpoint, a schema, an error type or client form error handling.
- [`docs/git-conventions.md`](docs/git-conventions.md): branch naming (`<type>/<feature>`), Conventional Commits types, scopes and imperative subjects, PR rules (human review required, squash-merge into `main`, never commit to `main` directly) and planned enforcement. Read it before creating a branch, writing a commit message or opening a PR.
- [`docs/payments.md`](docs/payments.md): payment methods (cash on delivery live, SSLCommerz planned), order status vs payment status, the fixed order status transitions, the COD flow, the future SSLCommerz flow with IPN signature and validation-API verification, and the related schema and API changes. Read it before touching order or payment status, checkout, or anything payment-related.
- [`docs/security.md`](docs/security.md): app-wide security rules, covering secrets in env vars (`.env` gitignored, `.env.example` as template, startup validation), JWT secret strength and rotation, CORS restricted to `CLIENT_URL`, CSRF, helmet headers, rate limits on auth, cart and checkout, SSLCommerz IPN verification, input validation and injection, escaping user-generated content on render, logging and dependencies. Read it before adding env vars, middleware, a public endpoint, a webhook, or anything that renders user content.
- [`docs/testing.md`](docs/testing.md): testing conventions, covering Jest + ts-jest unit tests for pure functions, services and Zod schemas (`*.test.ts` next to the file they test, models mocked), Playwright Test E2E specs (`*.spec.ts`, `playwright.config.ts` at the root, driven by the `run-qa-suite` skill, run in CI), the separate test database (never dev or prod) and the rule that every test is independent with no shared state or order dependencies. Read it before writing, reviewing or configuring any test.
- [`docs/testing-guide.md`](docs/testing-guide.md): practical testing guide written in Bangla, covering when to run unit tests vs E2E (a situation-by-situation table), the Jest and Playwright commands, what `npm run test:e2e` does behind the scenes, when a new test database is needed and how to create or rebuild it in pgAdmin, first-time setup on a new machine, and common errors. Read it when you're unsure which tests to run, or when setting up or repairing the test database.
- [`docs/ui.md`](docs/ui.md): UI conventions for shadcn/ui + Tailwind, covering where primitives live and how feature components compose them, storefront layouts (product grid, product detail, cart drawer, cart page with the order form and confirmation), admin layouts (support order queue, data tables, forms, stat cards), design tokens (type, spacing, radius, breakpoints, color) and the list of open TBD decisions. Read it before building or restyling any screen or component, or adding a design token.
