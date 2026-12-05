# JEWELT.shop Security

This doc collects the security rules for the whole app in one place. Topics with their own doc are summarized here and linked; the linked doc has the details.

## Secrets and configuration

- **Secrets live in environment variables only**: never in source code, never committed, never in client code.
- Each workspace with config has a **`.env.example` checked in as a template** (`server/.env.example`, `client/.env.example`) listing every key with safe placeholder values. Real values go in a local `.env`, which is **gitignored** (`.gitignore` ignores `.env` and `.env.*` and allows only `.env.example`).
- When a new env var is added, add it to the matching `.env.example` in the same change, with a comment saying what it is.
- The server loads env vars with Node's `--env-file-if-exists=.env` ([architecture.md](architecture.md)). In production, they come from the host's secret settings, not a file in the deploy.
- **Validate config at startup** with a Zod schema. The server refuses to start if a required variable is missing or weak (e.g. `JWT_SECRET` shorter than 32 bytes or still `change-me`).
- **Only `VITE_`-prefixed variables reach the browser**, and anything in them is public. Never put a secret in a `VITE_` variable or anywhere under `client/`.
- If a secret is ever committed, treat it as leaked: **rotate it first**, then remove it from the code. Removing it from git history doesn't help once it's been pushed.

| Secret                                                                       | Where         | Notes                                                                                                                        |
| ---------------------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                               | `server/.env` | Includes the database password                                                                                               |
| `JWT_SECRET`                                                                 | `server/.env` | At least 32 random bytes; see below                                                                                          |
| `CLOUDINARY_API_SECRET` (with `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`) | `server/.env` | Uploads, overwrites and deletes every file in the account. Server only; required at startup ([cloudinary.md](cloudinary.md)) |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`                           | `server/.env` | **Planned**, added when SSLCommerz is built ([payments.md](payments.md))                                                     |

## Authentication and sessions

Details in [auth.md](auth.md). In short:

- **Passwords are hashed with bcrypt** (cost factor 12) and never stored, logged or returned in plain text. Password length is capped at 72 bytes because bcrypt ignores the rest. Login failures always say "Invalid email or password" and take the same time whether or not the email exists.
- The JWT lives in an **httpOnly, `Secure`, `SameSite=Lax` cookie**, so page scripts can't read it. It carries only the user id and a token version, never the role.
- Roles are checked in **server middleware** on every protected request. Client role checks only change what's displayed ([admin.md](admin.md)).

### JWT secret

- **Strong:** at least 32 bytes from a cryptographically secure generator (e.g. `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`). Never a word, a reused password or the `.env.example` placeholder.
- **Different per environment:** development, staging and production each have their own secret.
- Verification pins the algorithm to `HS256`, so a forged token with a different algorithm (or `none`) is rejected.
- **Rotate on compromise** (or suspicion of it, e.g. a leaked `.env`, a departing staff member with server access): generate a new secret, deploy it, and every existing token stops verifying. All users must sign in again; that's the intended effect.
- To end one user's sessions without rotating the secret (password change, "log out everywhere", a compromised account), bump that user's `tokenVersion` ([auth.md](auth.md)).
- Scheduled rotation without logging everyone out (keeping the old secret valid for verification for a while): **TBD**.

## CORS

- CORS allows **only the known client origin(s)** from `CLIENT_URL` (comma-separated if there are several). No wildcard `*`.
- `credentials: true` is set so the auth cookie is sent, which is exactly why the origin list must be exact: wildcard origins with credentials would let any site make authenticated requests.
- Allowed methods are the ones the API uses (`GET`, `POST`, `PATCH`, `DELETE`) and allowed headers are just `Content-Type`.
- In development the client calls the API through Vite's `/api` proxy, so requests are same-origin and CORS doesn't come into play.
- The SSLCommerz IPN endpoint (planned) is called server-to-server, not from a browser, so CORS doesn't apply to it; its signature check protects it ([payments.md](payments.md)).

## CSRF

- The auth and cart cookies are `SameSite=Lax`, so browsers don't send them on cross-site `POST`, `PATCH` or `DELETE` requests.
- The API accepts request bodies only as `application/json` (`415` otherwise), which a plain HTML form on another site can't send. The single exception is the admin photo upload (`POST /api/v1/admin/products/:id/media`, `multipart/form-data`). A cross-site form could send multipart, but the browser won't attach the `SameSite=Lax` auth cookie to it, and the route also needs the admin role, so it stays protected.
- `GET` requests never change anything ([api.md](api.md)).
- If the client and API are ever served from different sites, revisit this and add CSRF tokens ([auth.md](auth.md)).

## Security headers (helmet)

- `helmet()` is the first middleware in the app, setting headers such as `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options`/`frame-ancestors` (no framing, to stop clickjacking) and `Referrer-Policy`.
- `app.disable('x-powered-by')` is redundant with helmet but harmless; keep the header off either way.
- A strict **Content Security Policy** for the client (no inline scripts, only our own origin plus anything the SSLCommerz checkout needs): **TBD**. The CSP is served with the client's HTML, so it depends on how the client is hosted.
- HTTPS everywhere in production. HSTS tells browsers to never use plain HTTP again.

## Rate limiting

Rate limits stop credential stuffing, fake orders and scraping. Limits apply **per IP**, plus per account or phone where that's the real target:

| Route                                            | Limited by          | Why                                                              |
| ------------------------------------------------ | ------------------- | ---------------------------------------------------------------- |
| `POST /api/v1/auth/login`                        | IP and email        | Password guessing and credential stuffing                        |
| `POST /api/v1/auth/signup`                       | IP                  | Account spam and email enumeration                               |
| `POST /api/v1/orders` (checkout)                 | IP and phone number | Fake COD orders cost support time and lock up stock              |
| `POST /api/v1/cart/items`                        | IP                  | Stops scripts from creating huge numbers of guest carts          |
| `POST /api/v1/admin/products/:id/media`          | Admin account       | Each upload holds up to 8 MB in memory and uses Cloudinary quota |
| `POST /api/v1/payments/sslcommerz/ipn` (planned) | IP                  | Junk requests to the public IPN endpoint                         |

- A limited request gets `429 RATE_LIMITED` in the normal envelope ([api.md](api.md)).
- If the server runs behind a proxy or load balancer, set Express's `trust proxy` correctly so limits use the real client IP, not the proxy's.
- Library: **`express-rate-limit`**, in-memory store (fine for one instance; a shared store like Redis is needed for several). Limits, all in `server/src/middleware/rate-limit.ts`:
  - Signup and login: 10 requests per 15 minutes per IP.
  - `POST /cart/items`: 60 per 15 minutes per IP.
  - `POST /admin/products/:id/media`: 60 per 15 minutes per admin (runs after `requireAuth`, keyed on the user id).
  - `POST /orders`: 10 per hour per IP, plus 3 per hour per phone number. The phone limit runs after validation, so it keys on the normalized number and `+880 1712…` and `01712…` share one budget.
- Bot protection on the order form (e.g. a CAPTCHA): **TBD** ([auth.md](auth.md)).

## Payment webhooks

The only planned payment webhook is the **SSLCommerz IPN** ([payments.md](payments.md)). Its payload is **never trusted until verified**:

1. Check the IPN signature (`verify_sign` / `verify_key`) in constant time.
2. Confirm the payment server-to-server with SSLCommerz's validation API, and use only the status it returns.
3. Check the transaction id belongs to our order and the amount and currency match our server-side total.
4. Process idempotently, so a repeated IPN can't apply a payment twice.

A browser redirect back from the payment page never marks anything paid. Card data never touches our systems, because payment happens on SSLCommerz's hosted page ([admin.md](admin.md)).

## Input validation and injection

- All request input is validated with **Zod at the route boundary** before a controller runs, with schemas shared with the client ([errors-and-validation.md](errors-and-validation.md)). Unknown fields are stripped, so a client can't set `role`, `userId`, prices or statuses.
- **SQL injection:** all queries go through Prisma, which parameterizes values. Raw SQL uses only the tagged-template `$queryRaw`/`$executeRaw`, never the `Unsafe` variants with user input ([architecture.md](architecture.md)).
- **Ownership checks are in the query itself** (`where: { id, userId }`), and someone else's record returns the same `404` as a missing one ([database.md](database.md)).
- Request body size is limited (limit **TBD**), and malformed JSON returns `400`.

## Rendering user-generated content

User-generated content includes order notes, names and addresses typed into the order form, support notes, and product names and descriptions entered by admins. **It is always escaped when rendered:**

- React escapes text in JSX by default (`<p>{order.customerNote}</p>`). Rely on that.
- **Never use `dangerouslySetInnerHTML`** with user or admin content. If rich text is ever needed (e.g. formatted product descriptions, **TBD**), sanitize it with a well-maintained HTML sanitizer on render, with a strict allowlist of tags.
- Never build HTML strings by concatenation, and never put user content into `href`, `src` or `style` without validating it. A `javascript:` URL in an `href` runs code. Phone links are built from the validated phone number only (`tel:` plus digits).
- The server returns data as JSON, never HTML built from user input.
- If content is ever rendered outside React (emails, PDFs, admin exports), escape it for that format too.

## Errors and logging

Details in [errors-and-validation.md](errors-and-validation.md):

- Clients never get stack traces, raw error messages, SQL or library error text. Unexpected errors return a generic `500` with a request id.
- Logs never contain passwords, hashes, tokens, cookies, auth headers or customer contact details. Log ids instead.

## Dependencies

- Dependencies are installed from the single root `package-lock.json` ([CLAUDE.md](../CLAUDE.md)), so every install gets the same versions.
- Run `npm audit` regularly and before releases; fix or consciously accept every high or critical finding.
- Prefer well-maintained packages, and review what a new dependency does before adding it.
- Automated dependency updates (e.g. Dependabot): **TBD**.

## Not yet decided

- Content Security Policy for the client.
- Rate-limit library, limits and shared store; bot protection on the order form.
- JWT secret rotation without forcing everyone to sign in again.
- Request body size limit.
- Whether product descriptions support rich text (would need a sanitizer).
- Automated dependency updates.
