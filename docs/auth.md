# JEWELT.shop Authentication and Authorization

JEWELT.shop uses **JWT-based auth**. The server issues a signed token on signup and login. The browser stores it in an **httpOnly cookie** and sends it with every API request. Auth middleware verifies the token, loads the user and attaches them to the request. Passwords are hashed with **bcrypt**.

There are two roles, `CUSTOMER` and `ADMIN` (the `Role` enum in [database.md](database.md)). The **server** enforces them in middleware. The client also reads the role, but only to decide which UI to show.

**Shopping does not require an account.** Guests get an anonymous cart through a separate cart cookie and can place orders from the cart page (see [Guest carts](#guest-carts) and the ordering flow in [database.md](database.md)). An account adds order history and a cart that follows the user across devices.

## Summary

| Concern           | Decision                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| Token             | JWT, HS256, signed with `JWT_SECRET`, lifetime `JWT_EXPIRES_IN` (currently `7d`)                  |
| Token payload     | `sub` (user id) and `ver` (token version), plus `iat`/`exp`. **No role, no email, no PII.**       |
| Storage           | httpOnly, `Secure` (production), `SameSite=Lax` cookie set by the server; never `localStorage`    |
| Sending           | The browser attaches the cookie to every same-site `/api/*` request automatically                 |
| Verification      | `requireAuth` middleware: verify signature and expiry, load the user, check `ver`, set `req.user` |
| Role source       | The `users` row loaded on each request, never the token or the client                             |
| Passwords         | bcrypt, cost factor 12                                                                            |
| Revocation        | Logout clears the cookie; "log out everywhere" and password changes bump `users.token_version`    |
| Client role check | From `GET /api/v1/auth/me`, used only to show/hide admin UI                                       |

## Why these choices

- **Cookie, not `localStorage`.** Any script that runs on the page (an XSS bug, a compromised dependency) can read `localStorage` and steal the token. An httpOnly cookie can't be read by JavaScript at all. The browser still stores it and sends it on every request, so the client never handles the token.
- **No role in the token.** A token is valid until it expires. If it carried the role, a demoted admin would keep admin access for up to 7 days. Loading the user on each request (one primary-key lookup) means role changes, bans and deleted accounts take effect immediately.
- **A token version for revocation.** A JWT can't be "deleted" on the server. Storing a `tokenVersion` on the user and putting it in the token as `ver` lets the server reject every older token by incrementing one number.

## Data model addition

`User` gets one column on top of the model in [database.md](database.md):

```prisma
model User {
  // ...existing fields
  tokenVersion Int @default(0) @map("token_version")
}
```

## Endpoints

All under `/api/v1/auth`. Request bodies are validated with Zod schemas from `@ecommerce/shared`.

| Method & path                  | Auth     | What it does                                                                                       |
| ------------------------------ | -------- | -------------------------------------------------------------------------------------------------- |
| `POST /api/v1/auth/signup`     | Public   | Creates a `CUSTOMER`, sets the auth cookie, returns the user. Returns `409` if the email is taken. |
| `POST /api/v1/auth/login`      | Public   | Checks email and password, sets the auth cookie, returns the user. Returns `401` on failure.       |
| `POST /api/v1/auth/logout`     | Public   | Clears the auth cookie. Returns `200` with `data: null`.                                           |
| `POST /api/v1/auth/logout-all` | Customer | Increments `tokenVersion` (ending every session on every device) and clears the cookie.            |
| `GET /api/v1/auth/me`          | Customer | Returns the signed-in user `{ id, email, name, role }`, or `401`.                                  |

The user object returned to the client never includes `passwordHash` or `tokenVersion`.

### Signup

1. Validate the body: `email`, `password`, `name`. The schema has **no `role` field**, and the server ignores any extra fields. Every signup creates a `CUSTOMER` ([database.md](database.md): only the seed script or an admin action creates an `ADMIN`).
2. Hash the password with bcrypt.
3. Insert the user. A unique violation on `email` (citext, so case-insensitive) returns `409`.
4. Issue the token and set the cookie (see below).

### Login

1. Validate the body: `email`, `password`.
2. Look up the user by email. **If no user exists, still run `bcrypt.compare` against a fixed dummy hash**, so the response takes the same time whether or not the email is registered.
3. If the user is missing or the password doesn't match, return `401` with the same message either way: "Invalid email or password". Never say which one was wrong.
4. On success, issue the token and set the cookie.

Signup's `409` does reveal that an email is registered. That trade-off is normal for a store, since telling someone "you already have an account" is useful. Rate limiting (below) keeps it from being used to scan for emails at scale.

## Passwords

- Hash with **bcrypt, cost factor 12**. Store only the hash, in `users.password_hash`. Plain passwords are never stored, logged or returned.
- Compare with `bcrypt.compare`, never by re-hashing and comparing strings.
- Password rules, enforced in the shared Zod schema: at least 8 characters, and **at most 72 bytes**, since bcrypt silently ignores anything after the 72nd byte.
- Package: `bcrypt` (native). If native builds cause trouble on a machine, `bcryptjs` is a drop-in pure-JS alternative with the same hashes.

## Issuing the token

```ts
// server/src/services/auth-service.ts (sketch)
const token = signJwt({ sub: user.id, ver: user.tokenVersion }); // HS256, JWT_SECRET, exp = JWT_EXPIRES_IN

res.cookie(AUTH_COOKIE, token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api',
  maxAge: tokenLifetimeMs, // same as JWT_EXPIRES_IN
});
```

- `JWT_SECRET` must be a long random value (at least 32 random bytes). The server refuses to start if it's missing or still `change-me`.
- Verification **pins the algorithm** to `HS256` and rejects anything else, including `none`.
- JWT library: **`jose`** (`server/src/lib/jwt.ts`). Cookies are read with `cookie-parser`. Passwords use **`bcryptjs`** (pure JS, same hashes as `bcrypt`, no native build). The auth cookie is named `auth_token`.

## Middleware

Both live in `server/src/middleware/` and are attached per route (see [architecture.md](architecture.md)).

### `requireAuth`

1. Read the token from the auth cookie. No cookie: `401`.
2. Verify the signature, algorithm and expiry. Any failure: `401`.
3. Load the user by `sub`, selecting only `id`, `role` and `tokenVersion`. No user, or `tokenVersion !== ver`: `401`.
4. Set `req.user = { id, role }` and continue.

```ts
// server/src/types/express.d.ts
import type { Role } from '@ecommerce/shared';

declare module 'express-serve-static-core' {
  interface Request {
    user?: { id: string; role: Role };
  }
}
```

Controllers and services read the user id from `req.user.id` only. A user id in the body, query string or URL is never used to decide whose data to read (see "Customers: ownership lives in the WHERE clause" in [database.md](database.md)).

### `requireAdmin`

Runs **after** `requireAuth`. If `req.user.role !== 'ADMIN'`, it returns `403` before any controller or query runs.

```ts
router.get('/api/v1/admin/orders', requireAuth, requireAdmin, adminOrderController.list);
```

### Status codes

| Situation                                         | Status                                                  |
| ------------------------------------------------- | ------------------------------------------------------- |
| No token, bad token, expired token, stale `ver`   | `401`                                                   |
| Signed in, but not an admin, on an admin route    | `403`                                                   |
| Signed in, but the record belongs to someone else | `404` (same as missing; see [database.md](database.md)) |

## Route protection

| Route group                                                         | Middleware                                                                              |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Catalog (products, variants) reads                                  | None (public)                                                                           |
| `POST /api/v1/auth/signup`, `login`, `logout`                       | None (rate-limited)                                                                     |
| Cart and placing an order (`/api/v1/cart/*`, `POST /api/v1/orders`) | `resolveCartOwner` (guest **or** signed in); placing an order is rate-limited           |
| My orders, `me`, `logout-all`                                       | `requireAuth`                                                                           |
| Everything under `/api/v1/admin/*`                                  | `requireAuth`, `requireAdmin`                                                           |
| SSLCommerz IPN (`POST /api/v1/payments/sslcommerz/ipn`, planned)    | None; authenticated by signature and validation-API checks ([payments.md](payments.md)) |

## Guest carts

Guests can add to cart and place orders without an account. Their cart is identified by a **cart cookie**, separate from the auth cookie.

| Concern  | Decision                                                                                                                                                                                                                                           |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Token    | 32 random bytes from `crypto.randomBytes`, base64url. Not a JWT: it carries no data, it is only a lookup key.                                                                                                                                      |
| Storage  | Cookie `cart_token`: httpOnly, `Secure` (production), `SameSite=Lax`, `path: '/api'`. A **session cookie** (no `maxAge`): it lasts until the browser closes.                                                                                       |
| Database | Only the **SHA-256 hash** is stored (`carts.guest_token_hash`), so a database leak doesn't expose usable cart cookies.                                                                                                                             |
| Created  | Lazily, on the first add-to-cart by a visitor with no auth cookie and no cart cookie. Browsing never creates carts. A cookie that points at a checked-out or abandoned cart gets a fresh token on the next add, since the hash is unique per cart. |

### `resolveCartOwner` middleware

Runs on cart and order-placing routes instead of `requireAuth`:

1. If a valid auth cookie is present, run the same checks as `requireAuth`, set `req.user` and set `req.cartOwner = { userId }`.
2. Otherwise, if a cart cookie is present, set `req.cartOwner = { guestTokenHash: sha256(token) }`.
3. Otherwise, set no owner. Read routes return an empty cart; add-to-cart creates the guest cart and sets the cookie.

An invalid or expired auth cookie is treated as "not signed in", never as an error on these routes, so a shopper with a stale login can still use a guest cart. Cart queries always put `req.cartOwner` in their `where` clause (see [database.md](database.md)).

### On signup and login

If the request carries a cart cookie, the guest cart is merged into the user's active cart in the same request, and the cart cookie is cleared (merge rules in [database.md](database.md)).

### Guest orders

- An order placed by a guest has `userId = NULL` and the contact details from the form. The response shows the order's unique ID (`orderNumber`) and a summary.
- **Guests cannot view or track past orders.** There is no guest order history and no lookup endpoint, so no order data is ever served without an account. Only signed-in customers get order history (`requireAuth`).
- Placing an order clears the guest's cart cookie: the cart is now `CHECKED_OUT`, and the next add-to-cart starts a new guest cart.
- Placing an order is the main abuse target: fake orders cost support time and reserve stock. It is **rate-limited**: 10 per hour per IP and 3 per hour per phone number. The phone number is validated in the shared Zod schema as a Bangladeshi mobile number, normalized to `01XXXXXXXXX` ([api.md](api.md)). Bot protection such as a CAPTCHA: **TBD**.
- Order contact details are personal data: never log them, and only admins can read them back.

## Client

- The client never sees or stores the token. Requests to `/api/*` include the cookie automatically. In development, Vite proxies `/api` to the server, so requests stay same-origin.
- An `AuthProvider` in `client/src/features/auth/` calls `GET /api/v1/auth/me` on startup and keeps the current user (`id`, `email`, `name`, `role`) in React state. `401` means signed out.
- Any API response of `401` clears the stored user and sends the shopper to the login page, returning them to where they were afterwards.
- **Role checks on the client are for display only.** Admin navigation and pages are hidden unless `user.role === 'ADMIN'`, and the client redirects non-admins away from admin routes. Anyone can bypass client code, so the server's `requireAdmin` is what actually protects admin data.

## Protections

- **XSS:** the token is httpOnly, so injected scripts can't read it. `helmet` sets security headers; a strict Content Security Policy is **TBD**.
- **CSRF:** `SameSite=Lax` stops the browser from sending the cookie on cross-site `POST`, `PATCH` and `DELETE` requests. The API also accepts only `application/json` bodies, which a plain HTML form can't send. If the client and API ever end up on different sites, revisit this (a CSRF token would then be needed).
- **CORS:** only `CLIENT_URL` is allowed, with `credentials: true` so the cookie is sent. Never combine `credentials: true` with a wildcard origin.
- **Brute force and spam:** rate-limit `signup` and `login` per IP and per email, and `POST /api/v1/orders` per IP and per phone. Library: **`express-rate-limit`**. Signup and login: 10 requests per 15 minutes per IP. Orders: 10 per hour per IP and 3 per hour per phone (`server/src/middleware/rate-limit.ts`). Per-email limits: **TBD**.
- **HTTPS:** required in production; the cookie is `Secure` there.
- **Logging:** never log passwords, password hashes, tokens or the `Cookie` header.

## Not yet decided

- Per-email login limits.
- Whether to move to short-lived access tokens plus rotating refresh tokens (needs a `refresh_tokens` table). The current design is a single token with a 7-day lifetime, revoked via `tokenVersion`.
- Password reset and email verification flows.
- Bot protection on the order form.
- Content Security Policy.
