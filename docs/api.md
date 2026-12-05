# JEWELT.shop REST API

The Express server exposes a **REST API under `/api/v1`**. It's the only way the client reads or changes data (see [architecture.md](architecture.md)). Every response uses one envelope shape, status codes carry meaning, and controllers stay thin.

## Conventions

- **Base path:** `/api/v1`. A breaking change gets a new version (`/api/v2`) served alongside the old one until clients move. Additive changes (new fields, new endpoints) stay in `v1`. In development, Vite proxies `/api` to `http://localhost:4000`.
- **Resources are plural nouns:** `/api/v1/products`, `/api/v1/orders`. The exception is `/api/v1/cart`, a **singleton**: each visitor has exactly one active cart, resolved from their login or guest cart cookie, so it takes no id.
- **No verbs in paths.** Actions are expressed with HTTP methods. Status changes are `PATCH`es of a field, not `/confirm` or `/cancel` endpoints.
- **Admin endpoints live under `/api/v1/admin/*`.** Admin routes are therefore separate from customer routes, and the whole prefix sits behind `requireAuth` + `requireAdmin` (see [auth.md](auth.md)).
- **JSON only.** Requests with a body must send `Content-Type: application/json`; anything else gets `415`. This is also part of the CSRF protection in [auth.md](auth.md). The one exception is the admin photo upload (`POST /api/v1/admin/products/:id/media`), which is `multipart/form-data`; it still needs the `SameSite=Lax` auth cookie and the admin role.
- **Field names are camelCase** in requests and responses, matching the Prisma and shared types.
- **Money is integer cents** (`priceCents`, `totalCents`), as in [database.md](database.md). The client formats it for display and never does price math.
- **Ids are UUIDs.** Products are addressed by `slug` on public routes and by `id` on admin routes. Orders are shown to customers by `orderNumber`.
- **Timestamps** are ISO 8601 strings in UTC.

## HTTP methods

| Method   | Use                                                 | Success status                   |
| -------- | --------------------------------------------------- | -------------------------------- |
| `GET`    | Read a resource or list. Never changes anything.    | `200`                            |
| `POST`   | Create a resource (or start an action like signup). | `201` on create, otherwise `200` |
| `PATCH`  | Change some fields of an existing resource.         | `200`                            |
| `PUT`    | Not used. Partial updates use `PATCH`.              | n/a                              |
| `DELETE` | Remove (or, for products, archive) a resource.      | `200`                            |

Every success response has a body (see below), so the API **never returns `204`**: a "nothing to return" success is `200` with `data: null`.

## Response shape

Every response, success or failure, uses the same envelope. The types live in `@ecommerce/shared` so client and server agree on them.

```ts
// shared/src/api.ts
export type ApiSuccess<T> = { success: true; data: T };
export type ApiError = {
  success: false;
  error: {
    message: string; // human-readable, safe to show the user
    code: string; // machine-readable, e.g. 'VALIDATION_ERROR', 'OUT_OF_STOCK'
    details?: { path: string; message: string }[]; // field errors, validation only
    requestId: string; // matches the server log line, for support
  };
};
export type ApiResponse<T> = ApiSuccess<T> | ApiError;
```

```json
{ "success": true, "data": { "id": "…", "name": "Gold hoop earrings", "priceCents": 4900 } }
```

```json
{
  "success": false,
  "error": {
    "message": "Please fix the highlighted fields.",
    "code": "VALIDATION_ERROR",
    "details": [{ "path": "phone", "message": "Enter a valid phone number" }]
  }
}
```

- **Lists** put pagination inside `data`: `{ items: [...], page, pageSize, total }`. Lists are always paginated server-side, with `?page=` and `?pageSize=` query params. Default page size **24**, maximum **48** (larger values return `400 VALIDATION_ERROR`). A page past the end returns `200` with `items: []`. Every list shape is built with `paginated()` from `shared/src/api.ts`.
- Error messages never include stack traces, SQL, internal ids of other users, or which part of a login was wrong. In production, an unexpected error returns a generic `500` message; the details go to the server log only.

## Status codes

| Status | `error.code` (examples)                                                                                                                 | When                                                                                                        |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `200`  |                                                                                                                                         | Success (read, update, delete, actions)                                                                     |
| `201`  |                                                                                                                                         | A resource was created (`POST /orders`, `POST /admin/products`, signup)                                     |
| `400`  | `VALIDATION_ERROR`, `CART_EMPTY`, `PAYMENT_METHOD_UNAVAILABLE`                                                                          | Body, params or query failed Zod validation, or the request makes no sense                                  |
| `401`  | `UNAUTHENTICATED`                                                                                                                       | No valid auth token on a route that needs one                                                               |
| `403`  | `FORBIDDEN`                                                                                                                             | Signed in, but not an admin, on an admin route                                                              |
| `404`  | `NOT_FOUND`                                                                                                                             | The resource doesn't exist **or belongs to someone else** (same response)                                   |
| `409`  | `OUT_OF_STOCK`, `PRODUCT_UNAVAILABLE`, `EMAIL_TAKEN`, `INVALID_STATUS_CHANGE`, `STOCK_CHANGED`, `SLUG_TAKEN`, `SKU_TAKEN`, `SIZE_TAKEN` | The request conflicts with current state. The `*_TAKEN` codes carry field `details` like a validation error |
| `413`  | `PAYLOAD_TOO_LARGE`                                                                                                                     | JSON body over 100 kB, or a photo over 8 MB                                                                 |
| `415`  | `UNSUPPORTED_MEDIA_TYPE`                                                                                                                | Body sent without `Content-Type: application/json`                                                          |
| `429`  | `RATE_LIMITED`                                                                                                                          | Too many requests (login, signup, placing orders, photo uploads)                                            |
| `500`  | `INTERNAL_ERROR`                                                                                                                        | Anything unexpected                                                                                         |
| `502`  | `UPLOAD_FAILED`                                                                                                                         | Cloudinary refused or failed a photo upload                                                                 |

The full list of error codes lives as a union type in `@ecommerce/shared`, so the client can switch on them safely.

## How a request is handled

Layering follows [architecture.md](architecture.md): **route → middleware → controller → service → model**.

- **Routes** (`server/src/routes/`) map method and path to a controller and attach middleware in order: auth (`requireAuth`, `resolveCartOwner`, `requireAdmin`), rate limits, then `validate()` with the endpoint's shared Zod schemas (see [errors-and-validation.md](errors-and-validation.md)).
- **Controllers** (`server/src/controllers/`) stay thin: read the already-validated input, call **one** service function, send the result with the envelope helper. No validation, no business rules, no Prisma calls.
- **Services** (`server/src/services/`) hold all logic: prices, stock, status transitions, transactions.
- **Errors** are thrown as typed errors (`NotFoundError`, `ConflictError`, …) and turned into the envelope by one error-handling middleware, which also hides unexpected errors behind a generic `500` (see [errors-and-validation.md](errors-and-validation.md)). Controllers never build error responses by hand. Express 5 forwards rejected promises from async handlers to it automatically.

```ts
// server/src/controllers/order-controller.ts
export async function placeOrder(
  req: Request<unknown, unknown, PlaceOrderBody>,
  res: Response,
): Promise<void> {
  const contact = req.body; // already parsed by validate({ body: placeOrderBodySchema }) on the route
  if (!req.cartOwner) throw new BadRequestError('Cart is empty', 'CART_EMPTY');
  const order = await orderService.placeOrder(req.cartOwner, contact);
  res.status(201).json(ok(order)); // ok(data) → { success: true, data }
}
```

## Access levels

| Level      | Middleware                    | Who                                           |
| ---------- | ----------------------------- | --------------------------------------------- |
| Public     | none                          | Anyone                                        |
| Cart owner | `resolveCartOwner`            | A guest (cart cookie) **or** a signed-in user |
| Customer   | `requireAuth`                 | Any signed-in user                            |
| Admin      | `requireAuth`, `requireAdmin` | Signed-in users with role `ADMIN`             |

Cart and checkout are open to guests, so they use **cart owner**, not customer. A guest has no order history, so "my orders" requires a token. See [auth.md](auth.md) for how each middleware works.

## Endpoints

### Auth (`/api/v1/auth`)

Detailed in [auth.md](auth.md).

| Method & path                  | Access   | Success | Notes                                               |
| ------------------------------ | -------- | ------- | --------------------------------------------------- |
| `POST /api/v1/auth/signup`     | Public   | `201`   | Sets auth cookie; merges a guest cart; rate-limited |
| `POST /api/v1/auth/login`      | Public   | `200`   | Sets auth cookie; merges a guest cart; rate-limited |
| `POST /api/v1/auth/logout`     | Public   | `200`   | Clears auth cookie; `data: null`                    |
| `POST /api/v1/auth/logout-all` | Customer | `200`   | Bumps `tokenVersion`; `data: null`                  |
| `GET /api/v1/auth/me`          | Customer | `200`   | Current user `{ id, email, name, role }`            |

### Products (public)

| Method & path                | Access | Success | Notes                                                                                                                                                                                                                                                                                                                              |
| ---------------------------- | ------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/products`       | Public | `200`   | Active products only, paginated. Query (`productListQuerySchema`): `category` (a category slug), `sort` (`newest` default, `price-asc`, `price-desc`; price sorts use the base `priceCents`), `page`, `pageSize`. Items are `ProductSummary`: card image, base price and `sizes: [{ size, inStock }]`                              |
| `GET /api/v1/products/:slug` | Public | `200`   | `ProductDetail`: name, description, base `priceCents`, all `images` in position order, and `variants: [{ id, size, priceCents, inStock, onlyLeft? }]` (`priceCents` is the effective price). Archived or missing: `404 NOT_FOUND`. A slug that isn't lowercase letters, digits and hyphens: `400 VALIDATION_ERROR` (`params.slug`) |

Public product responses show whether a size is in stock (`inStock: boolean`) and never exact stock counts. The only number sent is `onlyLeft`, on the product detail, when a size has `LOW_STOCK_THRESHOLD` (3) or fewer left.

### Cart (`/api/v1/cart`, cart owner)

| Method & path                       | Success | Notes                                                                                                                                    |
| ----------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/cart`                  | `200`   | The active cart with items and server-computed totals. No cart yet: an empty cart                                                        |
| `POST /api/v1/cart/items`           | `201`   | Body `{ variantId, quantity }`. Creates the guest cart and cookie if needed. Same variant already in the cart: quantity is added (`200`) |
| `PATCH /api/v1/cart/items/:itemId`  | `200`   | Body `{ quantity }` (≥ 1)                                                                                                                |
| `DELETE /api/v1/cart/items/:itemId` | `200`   | Removes the line; returns the updated cart                                                                                               |

Every cart write returns the **whole updated cart**, so the client never computes totals. An item id that isn't in the caller's cart returns `404`, and so does any item route for a visitor with no cart.

- **Quantity rules.** `quantity` is a whole number from 1 to `MAX_LINE_QUANTITY` (10, in `shared/src/cart.ts`); anything else is `400 VALIDATION_ERROR`. A line may never hold more than `min(stock, 10)`: an add or update past that returns `409 OUT_OF_STOCK`, with a message such as "Only 2 pieces are available in this size." Adding a sold-out size or an archived product returns `409 OUT_OF_STOCK` or `404`.
- **Add.** `quantity` defaults to 1. It responds `201` when a new line is created and `200` when an existing line's quantity goes up.
- **`GET` never writes.** If stock drops or a product is archived after it was added, the line is reported through its `status`, and the shopper fixes it.

The cart shape (`cartSchema`):

```ts
type Cart = {
  items: CartLine[];
  itemCount: number; // units across available lines (the header badge)
  subtotalCents: number; // available lines only
  shippingCents: number; // 0 until shipping rules exist
  totalCents: number;
  canCheckout: boolean; // has items and every line is 'ok'
};
type CartLine = {
  id: string;
  variantId: string;
  productSlug: string;
  productName: string;
  imageUrl: string;
  imageAlt: string;
  size: string;
  unitPriceCents: number; // current effective price (override ?? base)
  quantity: number;
  maxQuantity: number; // min(stock, 10); 0 when unavailable
  lineTotalCents: number;
  status: 'ok' | 'exceeds-stock' | 'unavailable';
};
```

`maxQuantity` is the one place exact stock reaches the client, and only when 10 or fewer are left. That's what lets the quantity stepper stop at the right number.

### Orders (customer and guest)

| Method & path                     | Access     | Success | Notes                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------- | ---------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/orders`             | Cart owner | `201`   | Places an order from the active cart. Body: `{ name, phone, email?, address, note?, paymentMethod? }` (`paymentMethod` defaults to `COD`; `SSLCOMMERZ` returns `400 PAYMENT_METHOD_UNAVAILABLE` until built, see [payments.md](payments.md)). Runs the checkout transaction in [database.md](database.md). Rate-limited per IP and phone |
| `GET /api/v1/orders`              | Customer   | `200`   | The caller's own orders, newest first, paginated (`orderListQuerySchema`: `page`, `pageSize` default 10, max 48). Items are `OrderSummary`                                                                                                                                                                                               |
| `GET /api/v1/orders/:orderNumber` | Customer   | `200`   | One of the caller's orders, as `OrderDetail`. Someone else's or missing: `404`. A number that isn't a positive integer: `400` (`params.orderNumber`)                                                                                                                                                                                     |

Customers and guests can't change or cancel an order through the API; they contact support. Guests can't list or reopen orders: the `POST` response is the only time they see the order.

`POST /api/v1/orders` details (`placeOrderBodySchema` in `shared/src/order.ts`):

- **Phone** must be a Bangladeshi mobile number. `01712345678`, `+880 1712-345678` and `8801712345678` are all accepted. Spaces, dashes and brackets are ignored, and the number is stored in the 11-digit local form `01[3-9]XXXXXXXX`.
- `name` 1–100 characters, `address` 5–500, `note` up to 500, `email` optional. A blank `email` or `note` counts as not given.
- Errors:
  - The visitor has no cart, or it's empty: `400 CART_EMPTY`.
  - A product in the cart was archived: `409 PRODUCT_UNAVAILABLE`.
  - A size ran out while ordering: `409 OUT_OF_STOCK`, naming the product and size.
  - The whole transaction rolls back on any of these.
- **Response** (`201`, `placedOrderSchema`): `{ orderNumber, status, paymentMethod, contactPhone, items: [{ productName, size, unitPriceCents, quantity }], subtotalCents, shippingCents, totalCents }`.
- A guest's cart cookie is cleared in the response, so their next add-to-cart starts a new cart.

Order history (`requireAuth`; a guest gets `401`). Both queries put `userId` from `req.user` in the `where`, so a customer only ever sees their own orders. Orders are addressed by `orderNumber`, the number customers quote on calls. Guest orders have no `userId` and never appear in any history.

- **`OrderSummary`:** `{ orderNumber, createdAt, status, paymentMethod, paymentStatus, totalCents, itemCount }`. A page past the end returns `items: []`.
- **`OrderDetail`:**
  - Order: `{ orderNumber, createdAt, status, paymentMethod, paymentStatus, paidAt | null }`.
  - Contact: `{ contactName, contactPhone, contactEmail | null, shippingAddress, customerNote | null }`.
  - Items: `[{ productName, size, unitPriceCents, quantity, lineTotalCents, productSlug | null, imageUrl | null }]`. Name, size and price are the checkout snapshot. `productSlug` and `imageUrl` are set only while the piece is still for sale.
  - Totals: `{ subtotalCents, shippingCents, totalCents }`.
- **`supportNote` is never returned** to customers; it's internal to support.
- Admins see only their own orders here. All orders are under `/api/v1/admin/orders`.

### Admin (`/api/v1/admin/*`)

Every admin endpoint lives in one router (`server/src/routes/admin-routes.ts`) that runs `requireAuth` + `requireAdmin` before anything else: `401` without a session, `403` for a non-admin. Admin queries aren't scoped by owner ([admin.md](admin.md)).

#### Orders

| Method & path                             | Success | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/admin/orders`                | `200`   | All orders, guests included, paginated (default 20, max 48). Query (`adminOrderListQuerySchema`): `status`, `paymentStatus`, `paymentMethod`, `q` (an order number, or part of the phone or name), `sort` (`newest` default, `oldest`), `page`, `pageSize`. The support queue is `?status=PENDING&sort=oldest`. Items are `AdminOrderSummary`: order number, date, contact name and phone, `isGuest`, item count, total, payment method, payment status, order status                                                                                                                                 |
| `GET /api/v1/admin/orders/:orderNumber`   | `200`   | `AdminOrderDetail`: everything on the customer's `OrderDetail` plus `supportNote`, `isGuest`, `accountEmail`, and server-computed `allowedStatuses` and `canMarkPaid`, so the UI only offers allowed actions. By order number (what support reads out on calls), like the customer route                                                                                                                                                                                                                                                                                                              |
| `PATCH /api/v1/admin/orders/:orderNumber` | `200`   | Body `{ status?, paymentStatus?: 'PAID', supportNote? }` (at least one). The status must follow the transitions in [payments.md](payments.md), else `409 INVALID_STATUS_CHANGE` (`PENDING → PAID` is never allowed by hand). `paymentStatus: 'PAID'` only on a `DELIVERED` COD order with payment `PENDING`, and sets `paidAt`. Cancelling returns the order's units to stock. Status is applied first, so `DELIVERED` and `PAID` can be sent together. Conditional updates: if another admin changed the order first, `409 CONFLICT`. A blank note clears it. Returns the updated `AdminOrderDetail` |

#### Products and sizes

| Method & path                                           | Success | Notes                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/v1/admin/categories`                          | `200`   | All categories (`{ id, slug, name, isActive }`) in menu order, for the product form. Read-only for now                                                                                                                                                                                                                                                 |
| `GET /api/v1/admin/products`                            | `200`   | All products, archived included, most recently updated first, paginated. Query: `q` (name, slug or SKU), `categoryId`, `state` (`all`, `active`, `archived`), `page`, `pageSize`. Items show the card photo, size count and **exact** total stock                                                                                                      |
| `GET /api/v1/admin/products/:id`                        | `200`   | `AdminProductDetail`: fields, category, every size with exact stock, and the photos in order                                                                                                                                                                                                                                                           |
| `POST /api/v1/admin/products`                           | `201`   | `{ name, slug, description, categoryId, priceCents, isActive?, variants: [{ size, sku, stock, priceOverrideCents? }] }`. `isActive` defaults to `false`, so a new product stays hidden until it has photos. Slug or SKU in use: `409 SLUG_TAKEN` / `SKU_TAKEN` with field `details` (`slug`, `variants.0.sku`). Unknown category: `400` (`categoryId`) |
| `PATCH /api/v1/admin/products/:id`                      | `200`   | Any of name, slug, description, `categoryId`, `priceCents`, `isActive` (unarchive with `isActive: true`)                                                                                                                                                                                                                                               |
| `DELETE /api/v1/admin/products/:id`                     | `200`   | **Archives** the product (`isActive = false`); never deletes the row, so past orders stay intact                                                                                                                                                                                                                                                       |
| `POST /api/v1/admin/products/:id/variants`              | `201`   | Add a size. Same size on the product (case-insensitive): `409 SIZE_TAKEN`; SKU in use: `409 SKU_TAKEN`                                                                                                                                                                                                                                                 |
| `PATCH /api/v1/admin/products/:id/variants/:variantId`  | `200`   | Update size, SKU or price override (`null` removes it). A stock change sends `{ stock, expectedStock }`; if a sale changed the stock since the form loaded, `409 STOCK_CHANGED` ([admin.md](admin.md))                                                                                                                                                 |
| `DELETE /api/v1/admin/products/:id/variants/:variantId` | `200`   | Remove a size. Cart lines holding it go too; past order items keep their snapshot. The last size can't be removed (`400`)                                                                                                                                                                                                                              |

All product and size writes return the updated `AdminProductDetail`.

#### Photos

Photos go **through the server** to Cloudinary: multer holds the file in memory, then the Cloudinary SDK streams it up ([cloudinary.md](cloudinary.md)). Photos only for now: JPG, PNG or WebP, up to 8 MB.

| Method & path                                      | Success | Notes                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/admin/products/:id/media`            | `201`   | `multipart/form-data` with `file` (the photo) and `alt` (its description, required). Added after the last photo; the first photo becomes the card photo. Wrong type or no file: `400` (`file`); too large: `413`; Cloudinary failure: `502 UPLOAD_FAILED`. Rate-limited to 60 per 15 minutes per admin. If saving the row fails, the uploaded file is deleted again |
| `PUT /api/v1/admin/products/:id/media/order`       | `200`   | `{ mediaIds }`: every photo of the product, in the new order; the first becomes the card photo. A different set of photos (someone added or removed one): `409`                                                                                                                                                                                                     |
| `PATCH /api/v1/admin/products/:id/media/:mediaId`  | `200`   | `{ alt }`: change a photo's description                                                                                                                                                                                                                                                                                                                             |
| `DELETE /api/v1/admin/products/:id/media/:mediaId` | `200`   | Deletes the row, closes the gap (so position 0 stays filled), then deletes the file from Cloudinary. A failed Cloudinary delete is logged, not returned                                                                                                                                                                                                             |

Admin user management (listing customers, promoting admins): **TBD**. Until then, `npm run admin:promote -w @ecommerce/server -- <email>` makes an existing account an admin.

### Admin: stats (`/api/v1/admin/stats`)

| Method & path             | Success | Notes                                                                                                                                                                       |
| ------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/admin/stats` | `200`   | Dashboard numbers: orders awaiting a call, orders today, revenue from paid orders, delivered-but-unpaid COD orders, low-stock variants. Definitions in [admin.md](admin.md) |

### Payments (planned)

| Method & path                          | Access                                                        | Notes                                                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/payments/sslcommerz/ipn` | Public, verified by signature and SSLCommerz's validation API | **Not built yet.** SSLCommerz's server-to-server notification; the only thing that can mark an online payment paid. Uses SSLCommerz's response format, not the envelope. See [payments.md](payments.md) |

## Validation

- Every body, route param and query string is parsed by the `validate()` middleware on the route, with a Zod schema from `@ecommerce/shared`, before the controller runs. The client reuses the same schemas for forms. Details and the error format are in [errors-and-validation.md](errors-and-validation.md).
- Unknown body fields are stripped, never stored. In particular, no endpoint accepts `role`, `userId`, `status` or `paymentStatus` (outside the admin order `PATCH`), `paidAt`, prices or totals from a customer or guest.
- Route params that should be UUIDs are validated as UUIDs, so a malformed id returns `400` and never reaches the database.

## Not yet decided

- Default and maximum page size; product list filters and sort options.
- Admin user management endpoints.
- API documentation tooling (e.g. generating OpenAPI from the Zod schemas).
