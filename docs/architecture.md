# JEWELT.shop Architecture

JEWELT.shop is an e-commerce store built on the PERN stack (PostgreSQL, Express, React, Node) and written in TypeScript throughout. A single npm-workspaces repo holds three packages:

| Workspace | Package             | Role                                                |
| --------- | ------------------- | --------------------------------------------------- |
| `client/` | `@ecommerce/client` | React 19 + Vite single-page app (the storefront)    |
| `server/` | `@ecommerce/server` | Express 5 + Node REST API that owns business logic  |
| `shared/` | `@ecommerce/shared` | Zod schemas and TypeScript types used by both sides |

## System overview

```
┌──────────────────────┐   HTTP / JSON    ┌──────────────────────┐     Prisma     ┌──────────────┐
│  client (React SPA)  │ ───────────────▶ │  server (Express)    │ ─────────────▶ │  PostgreSQL  │
│  Vite, Tailwind,     │   /api/*         │  REST API, business  │                │              │
│  shadcn/ui           │ ◀─────────────── │  logic, auth         │ ◀───────────── │              │
└──────────┬───────────┘                  └──────────┬───────────┘                └──────────────┘
           │                                         │
           └──────────── @ecommerce/shared ──────────┘
                    (Zod schemas + inferred types)
```

### Boundaries

- **The server owns all business logic.** Pricing, stock checks, cart totals, order state changes, authentication and authorization all happen on the server. The client never decides anything the server would have to trust.
- **The client talks only to the REST API.** It never connects to the database, and it holds no database credentials or SQL. All data comes from `/api/*` requests.
- **Shopping doesn't require an account.** Guests get an anonymous cart through an httpOnly session cookie and place orders from the cart page with their name, phone, optional email and address. Each order gets a unique order ID. Guests can't track past orders; only signed-in customers have an order history. Payment is cash on delivery for now (SSLCommerz is planned): the support team calls each customer to confirm before shipping (see [database.md](database.md), [auth.md](auth.md) and [payments.md](payments.md)).
- **Shared code is contracts, not logic.** `shared/` holds request and response schemas and the types inferred from them. It has no runtime dependencies on Express, React or Prisma, so both sides can import it.

## Request flow

A typical request, for example `POST /api/v1/orders`:

1. A **page** or **feature component** in the client (here, the order form on the cart page) calls an API function, which sends JSON to `/api/v1/orders`. In development, Vite proxies `/api` to `http://localhost:4000`.
2. Global **middleware** on the server runs first: `helmet`, `cors` (restricted to `CLIENT_URL`, with credentials), JSON body parsing and cookie parsing. Then route-level auth runs where needed: `requireAuth` verifies the JWT cookie and attaches `req.user`, `resolveCartOwner` identifies the cart owner (signed-in user or guest cart cookie) on cart and order routes, and `requireAdmin` checks the role (see [auth.md](auth.md)).
3. The **route** matches the path and method and runs its middleware chain, ending in a controller.
4. The route's **`validate()` middleware** parses the body, params and query with Zod schemas from `@ecommerce/shared`. Invalid input stops here with a `400`.
5. The **controller** receives the parsed input, calls a service, and shapes the HTTP response.
6. The **service** applies the business rules (check stock, compute totals, create the order) and calls models. A service that spans several writes runs them in one transaction.
7. The **model** queries Postgres through the shared Prisma client and returns typed results.
8. Errors thrown anywhere in the chain reach the central error-handling middleware, which turns them into the standard error envelope. Success and error shapes, status codes and the endpoint list are in [api.md](api.md).

## Server (`server/`)

Express 5 with Prisma ORM over PostgreSQL, `helmet`, `cors` and `zod`. The TypeScript `rootDir` is `server/src`, so all application code lives under it. The Prisma schema and migrations sit beside it in `server/prisma/` (see [database.md](database.md)):

```
server/
├── prisma/
│   ├── schema.prisma     # Models, enums, relations, indexes
│   ├── migrations/       # Committed SQL migrations (incl. hand-written CHECKs)
│   └── seed.ts           # First admin + sample products
└── src/
    ├── index.ts          # Entry point: builds the app, mounts routes, starts listening
    ├── lib/prisma.ts     # The single cached PrismaClient
    ├── routes/           # URL + HTTP method → controller. No logic.
    ├── controllers/      # HTTP layer: read validated input, call services, send response
    ├── services/         # Business logic and transactions. Knows nothing about req/res.
    ├── models/           # Data access: Prisma queries, one file per model/aggregate
    └── middleware/       # auth, error handling, request validation, etc.
```

### Layer rules

| Layer       | Responsible for                                                               | Must not                                                      |
| ----------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Routes      | Mapping paths and methods to controllers; attaching route-level middleware    | Contain logic or touch the database                           |
| Controllers | Reading validated input from `req`, calling services, writing `res`           | Validate input, contain business rules or make database calls |
| Services    | Business rules, orchestration, transactions                                   | Import Express types or read `req`/`res`                      |
| Models      | Prisma queries, ownership filters, and shaping results                        | Contain business rules or call services                       |
| Middleware  | Cross-cutting concerns: auth (`requireAuth`, `requireAdmin`), errors, logging | Contain feature-specific business logic                       |

Dependencies point one way: **routes → controllers → services → models**. A lower layer never imports a higher one.

### Conventions

- Module resolution is `nodenext`, so relative imports need a `.js` extension (`import { getProduct } from '../services/product-service.js'`).
- All database access goes through Prisma and the client exported from `src/lib/prisma.ts`. Nothing else calls `new PrismaClient()`.
- Services own transactions (`prisma.$transaction`). Model functions accept an optional transaction client so a service can run several of them in one transaction.
- When raw SQL is unavoidable, use Prisma's tagged-template `$queryRaw` / `$executeRaw`, which parameterizes values. Never use the `Unsafe` variants with interpolated input.
- The signed-in user is always read from `req.user`, set by `requireAuth`, and the cart owner from `req.cartOwner`, set by `resolveCartOwner`. Never take a user id, cart owner or role from the request body, params or query string.
- Config comes from environment variables loaded with Node's `--env-file-if-exists=.env`. The keys are listed in `server/.env.example`: `PORT`, `CLIENT_URL`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`.

## Client (`client/`)

React 19 single-page app built with Vite 8, styled with Tailwind CSS v4 and shadcn/ui.

```
client/src/
├── main.tsx                  # Entry point
├── App.tsx                   # Root component and routing
├── index.css                 # Tailwind v4 theme and CSS variables
├── pages/                    # One component per route (home, product, cart, checkout, …)
├── features/
│   └── [feature]/            # e.g. cart/, catalog/, checkout/, auth/
│                             # Components, hooks and API calls for that feature
├── components/
│   └── ui/                   # shadcn/ui primitives (Button, Input, Dialog, …)
└── lib/                      # Small framework-agnostic helpers (cn(), etc.)
```

### Layer rules

- **Pages** compose features into a screen for one route. They stay thin: layout plus the features they need.
- **Features** (`features/[feature]/`) hold everything specific to one domain area: its components, hooks and the functions that call the API. A feature may use UI primitives and shared types. Prefer not to import from another feature; move code that several features need into `components/` or `lib/`.
- **UI primitives** (`components/ui/`) are generic, unstyled-by-domain building blocks, mostly generated by shadcn. They know nothing about products, carts or orders.

### Conventions

- The `@/` alias maps to `client/src/`.
- Only `VITE_`-prefixed environment variables reach the browser. Never put secrets in client env files.
- API response types come from `@ecommerce/shared`, so the client and server agree on shapes at compile time.
- The client never reads or stores the auth token: it lives in an httpOnly cookie. The current user and role come from `GET /api/v1/auth/me`, and the role is used only to show or hide UI (see [auth.md](auth.md)).

## Shared (`shared/`)

```
shared/src/
├── index.ts          # Re-exports every module
└── …                 # e.g. product.ts, cart.ts, order.ts, user.ts
```

- Define each contract once as a Zod schema and infer its type with `z.infer`. The server uses the schema to validate input; the client uses the type (and may reuse the schema for form validation).
- Both client and server consume the **compiled `dist/`** output. After changing shared, it must rebuild (`npm run dev` does this in watch mode; `build` and `typecheck` build it first).
- Keep it free of server-only or browser-only dependencies.

## Naming conventions

| Thing                                 | Convention | Example                                   |
| ------------------------------------- | ---------- | ----------------------------------------- |
| Files and folders                     | kebab-case | `product-service.ts`, `order-summary.tsx` |
| React components                      | PascalCase | `ProductCard`, `CheckoutForm`             |
| Types, interfaces, Zod-inferred types | PascalCase | `Product`, `CreateOrderInput`             |
| Variables and functions               | camelCase  | `getProductById`, `cartTotal`             |

A component file is still named in kebab-case: `ProductCard` lives in `product-card.tsx`.

## Development and build

```bash
npm run dev        # shared (tsc watch) + server on :4000 + client on :5173
npm run build      # shared → server → client
npm run typecheck  # builds shared, then type-checks every workspace
npm run lint       # ESLint across the repo
```

Requires Node 22.12 or newer (`.nvmrc` pins 22.18.0).
