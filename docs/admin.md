# JEWELT.shop Admin Area

The admin area is where staff manage the catalog, work through orders (including the support calls) and check how the store is doing. It is gated by the `ADMIN` role on **both** sides, with different jobs:

| Side   | Gate                                                            | Purpose                                                               |
| ------ | --------------------------------------------------------------- | --------------------------------------------------------------------- |
| Server | `requireAuth` + `requireAdmin` on every `/api/v1/admin/*` route | **Security.** The only check that protects admin data and actions     |
| Client | Role from `GET /api/v1/auth/me` hides or shows the `/admin` UI  | **Display only.** Keeps non-admins from seeing screens they can't use |

Anyone can change client code, so the client check is never relied on. Every admin action is authorised by server middleware before any query runs (see [auth.md](auth.md)).

## Who is an admin

- A user whose `role` is `ADMIN` ([database.md](database.md)). Sign-up always creates `CUSTOMER`s; the first admin comes from the seed script.
- The role is read from the database on every request, so removing someone's admin role takes effect on their next request, without waiting for their token to expire.
- Admin user management (listing users, promoting or demoting admins) in the UI: **TBD**. Until then, roles change through the seed script or directly in the database.

## Server side

- Every admin endpoint lives under **`/api/v1/admin/*`**, and that whole router is mounted behind `requireAuth` and `requireAdmin`. An admin endpoint is never added outside that prefix, and a customer endpoint never "also allows admins".
- `401` without a valid token, `403` for a signed-in non-admin, both before any controller runs.
- Admin code is kept in its own files (`admin-product-controller.ts`, `admin-order-service.ts`, …), so it can't be imported into customer routes by accident ([database.md](database.md)).
- Admin queries aren't scoped by ownership: admins see all orders, guests' included. They're still validated with shared Zod schemas ([errors-and-validation.md](errors-and-validation.md)) and follow the same business rules as everything else (status transitions, stock can't go negative).
- Full endpoint list: [api.md](api.md).

## Client side

- The admin UI is a **route group under `/admin`** with its own layout (sidebar and content area; see [ui.md](ui.md)).
- A route guard on the group checks the current user from `AuthProvider`:
  - Not signed in: send to login, returning to the admin page afterwards.
  - Signed in but not `ADMIN`: send to the storefront home (or show a not-found page) without revealing what's there.
- The "Admin" link in the storefront header only renders for admins.
- Admin pages call only `/api/v1/admin/*` endpoints. If one returns `401` or `403` (the role was removed mid-session, say), the client clears the user and leaves the admin area.
- Code lives in admin features such as `client/src/features/admin-products/`, `admin-orders/` and `admin-dashboard/`, and admin pages under `client/src/pages/admin/` ([architecture.md](architecture.md)). Client routing library: **TBD** ([ui.md](ui.md)).

```
/admin              → dashboard (stats)
/admin/orders       → order queue and list
/admin/orders/:id   → order detail
/admin/products     → product list
/admin/products/new → create product
/admin/products/:id → edit product and its size variants
```

## Managing products

| Action               | How                                                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List                 | All products, archived ones included, filterable by active/archived                                                                                     |
| Create               | Name, slug, description, base price, and one or more size variants (size, SKU, stock, optional price override)                                          |
| Edit                 | Any of the fields above. Slug and SKU must stay unique (`409` otherwise)                                                                                |
| "Delete"             | **Archives** the product (`isActive = false`): it disappears from the storefront but the row stays, so past orders are unaffected. It can be unarchived |
| Set stock per size   | Edit each variant's stock on the product page                                                                                                           |
| Add or remove a size | Add a variant, or remove one. Past order items keep their snapshot of the size and price                                                                |

### Setting stock safely

Checkout decrements stock at the same moment an admin might be editing it. A plain "set stock to 10" could overwrite a sale that happened while the form was open. So a stock update sends both the new value and the value the admin started from:

```json
{ "stock": 10, "expectedStock": 7 }
```

The server updates only if the stock is still `7` (`updateMany({ where: { id, stock: expectedStock } })`). If it changed in the meantime, it returns `409` and the UI shows the current value so the admin can try again. Stock can never be set below `0` (the database `CHECK` enforces this too).

Product images: **TBD** ([api.md](api.md)).

## Managing orders

Admins see **every** order, guest and customer, and work them through the flow in [payments.md](payments.md):

- **Support queue:** the default view lists `PENDING` orders oldest first, with a tap-to-call phone link. After the call, support moves the order to `PROCESSING`, or `CANCELLED` if the customer doesn't confirm.
- **Change status** along the allowed transitions only (`PROCESSING → SHIPPED → DELIVERED`, cancel from `PENDING`, `PAID` or `PROCESSING`). Anything else is rejected with `409`. Cancelling returns the reserved stock.
- **Mark COD orders paid:** once a COD order is `DELIVERED`, an admin marks the payment `PAID` after the cash is collected, which records `paidAt`. Admins can't mark an order's payment paid before delivery, and can never set an SSLCommerz payment to paid by hand: only a verified IPN does that.
- **Support notes:** an internal note per order for call outcomes. Never shown to the customer.
- **Filters:** order status, payment status (e.g. delivered but unpaid COD orders, for cash reconciliation), phone number, order number.
- Status changes use a conditional update, so two admins acting on the same order at once can't both apply a change ([database.md](database.md)).
- Admins can't edit an order's items, prices or totals after it's placed. Whether admins can edit the contact details or address (e.g. a typo found on the call): **TBD**.

## Store stats

The dashboard (`/admin`) shows a row of stat cards ([ui.md](ui.md)), served by `GET /api/v1/admin/stats`:

| Stat                         | Definition                                                              |
| ---------------------------- | ----------------------------------------------------------------------- |
| Orders awaiting a call       | Orders with status `PENDING` (links to the support queue)               |
| Orders today                 | Orders placed since midnight, excluding `CANCELLED`                     |
| Revenue (period)             | Sum of `totalCents` for orders with payment status `PAID` in the period |
| Delivered, cash not received | COD orders `DELIVERED` with payment status `PENDING`                    |
| Low stock                    | Variants of active products with stock at or below a threshold          |

- Revenue counts only money actually received (payment `PAID`), not orders placed.
- Time zone for "today" and period boundaries, the revenue period options, and the low-stock threshold: **TBD**.
- Charts and further metrics: **TBD**.
- All stats are computed on the server from the database. The client only displays them.

## Payment card data

Admins **never** see payment card data, because the store never has it:

- **Cash on delivery**, the only live method, involves no card details at all.
- **SSLCommerz** (planned) uses SSLCommerz's hosted payment page. Card numbers are entered on SSLCommerz's side and never reach our client, server, database or logs ([payments.md](payments.md)).
- When SSLCommerz is built, admins may see only non-sensitive payment references: payment method, payment status, amount, paid time and SSLCommerz's transaction id. Nothing that could identify or charge a card is ever stored or displayed.

## Data handling

- Order contact details (name, phone, email, address) are personal data. Admins see them because support needs them; they're never exported, logged or shown outside the admin area.
- Audit log of admin actions (who changed which order or product, and when): **TBD**, recommended before more than a few people have admin access.

## Not yet decided

- Admin user management UI.
- Whether admins can edit order contact details.
- Stats time zone, revenue periods, low-stock threshold, charts.
- Audit log.
- Product images.
- Client routing library.
