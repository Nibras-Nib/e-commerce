# JEWELT.shop Payments

JEWELT.shop supports two payment methods:

| Method                     | Status                          | How it works                                                                                                   |
| -------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Cash on delivery (COD)** | **Live: the only method today** | Order is placed immediately; payment is collected on delivery and marked paid by an admin                      |
| **SSLCommerz**             | **Planned, not implemented**    | Online payment through SSLCommerz's hosted gateway, confirmed only by a verified server-to-server notification |

Until SSLCommerz is built, every order is COD. Code and UI must not offer SSLCommerz, and the API rejects it (see [API](#api)).

## Two separate statuses

An order has an **order status** (where it is in fulfilment) and a **payment status** (whether money has been received). They're separate fields and change independently.

### Order status

A fixed set of states, in the `OrderStatus` enum ([database.md](database.md)):

| Status       | Meaning                                                                             |
| ------------ | ----------------------------------------------------------------------------------- |
| `PENDING`    | Placed. Waiting for the support call (COD) or for payment (SSLCommerz)              |
| `PAID`       | Online payment confirmed by SSLCommerz, waiting for processing. **SSLCommerz only** |
| `PROCESSING` | Confirmed and being prepared: COD after the support call, SSLCommerz after payment  |
| `SHIPPED`    | Handed to delivery                                                                  |
| `DELIVERED`  | Received by the customer                                                            |
| `CANCELLED`  | Cancelled; reserved stock has been returned                                         |

Allowed transitions. The order service rejects anything else with `409 INVALID_STATUS_CHANGE`:

```
COD:         PENDING ──(support call)──▶ PROCESSING ──▶ SHIPPED ──▶ DELIVERED
SSLCommerz:  PENDING ──(verified IPN)──▶ PAID ──▶ PROCESSING ──▶ SHIPPED ──▶ DELIVERED

CANCELLED is reachable from PENDING, PAID and PROCESSING. SHIPPED, DELIVERED and CANCELLED orders can't be cancelled.
```

- `PENDING → PAID` happens **only** in the SSLCommerz IPN handler, never from an admin or client request.
- COD orders never enter `PAID`. A COD order's payment is tracked by its payment status alone.
- Who can move an order: admins (support) for every transition except `PENDING → PAID`.

> **Overlap to be aware of:** `PAID` exists both as an order status and as a payment status. For SSLCommerz orders they always change together, in the same transaction. If this proves confusing, a later option is to drop `PAID` from the order status and let SSLCommerz orders go `PENDING → PROCESSING` once the payment status is `PAID`.

### Payment status

`PaymentStatus` enum:

| Status     | Meaning                                                                                |
| ---------- | -------------------------------------------------------------------------------------- |
| `PENDING`  | Not paid yet. Every order starts here                                                  |
| `PAID`     | Money received: an admin recorded cash collected (COD), or a verified IPN (SSLCommerz) |
| `FAILED`   | An online payment attempt failed or was cancelled (SSLCommerz only)                    |
| `REFUNDED` | Money returned to the customer. Refund process: **TBD**                                |

## Cash on delivery (live)

1. The customer submits the order form on the cart page. The order is created **immediately** with `paymentMethod = COD`, order status `PENDING` and payment status `PENDING`, and stock is reserved ([database.md](database.md)).
2. The support team calls the customer. If they confirm, support moves the order to `PROCESSING`; if not, to `CANCELLED` (stock returned).
3. Support ships the order (`SHIPPED`), and the courier collects the cash.
4. After delivery, an admin sets the order to `DELIVERED` and **marks the payment `PAID`**, which also records `paidAt`.

Rules:

- Only an admin can mark a COD payment `PAID`, and only once the order is `DELIVERED`.
- An order that is `DELIVERED` but still payment `PENDING` means cash hasn't been reconciled yet. The admin order list can filter for this.
- Cancelling a COD order leaves its payment status `PENDING` (nothing was paid).
- Delivery charges for COD (`shippingCents`): **TBD**.

## SSLCommerz (planned)

Nothing in this section is built yet. It describes how SSLCommerz will plug in, so today's schema and code don't block it.

### Flow

SSLCommerz uses a **hosted payment page**: the customer pays on SSLCommerz's page (by redirect, or in its EasyCheckout popup), never in a card form on our site.

1. The customer submits the order form with `paymentMethod = SSLCOMMERZ`. The server creates the order (order status `PENDING`, payment status `PENDING`), reserving stock as for COD.
2. The server calls SSLCommerz's **session API** with the store credentials, the amount computed on the server, a unique transaction id (`tran_id`) tied to the order, and the callback URLs. SSLCommerz returns a **gateway URL**.
3. The client sends the customer to that gateway URL (or opens EasyCheckout with it).
4. After paying, SSLCommerz redirects the browser to our success, fail or cancel URL. **These redirects are only for showing a result page. They never mark anything paid**, because a browser redirect can be faked.
5. Separately, SSLCommerz sends an **IPN** (Instant Payment Notification, its webhook) from its servers to our IPN endpoint. Only a verified IPN can mark the payment `PAID` (see below).
6. In one transaction, the IPN handler sets payment status `PAID`, sets `paidAt`, and moves the order `PENDING → PAID`. Support then processes it as usual.

If payment fails or the customer abandons it, the order stays `PENDING` with payment `FAILED` (or still `PENDING`). Whether and when such orders are cancelled automatically (releasing stock): **TBD**.

### Verifying the IPN

Every IPN is verified before anything changes. **Never skip any step, in any environment.**

1. **Check the signature.** The IPN carries `verify_sign` and `verify_key`. Recompute the hash over the fields named in `verify_key` together with the hashed store password, as SSLCommerz specifies, and compare in constant time. Mismatch: reject.
2. **Confirm with SSLCommerz's validation API.** Call it server-to-server with the IPN's `val_id`. Trust only the status that comes back from that call, never the status in the IPN body itself.
3. **Match it to our order.** The `tran_id` must belong to an existing order whose payment is still pending, and the validated **amount and currency must equal the order's total** computed on our server. Mismatch: reject and log for investigation.
4. **Process it idempotently.** SSLCommerz can send the same IPN more than once. If the payment is already `PAID`, return success without changing anything. Store `val_id` / `bank_tran_id` with a unique constraint so one payment can't be applied twice.
5. Respond `200` once processed. The IPN endpoint uses its own response format for SSLCommerz, not the client envelope from [api.md](api.md).

The exact signature algorithm, field list and validation API URLs come from SSLCommerz's current documentation and must be checked against it when this is built.

### Security rules

- The amount sent to SSLCommerz and the amount checked in the IPN come from the **server's** order total, never from the client.
- Store credentials (`SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, sandbox/live flag) live in server environment variables only, never in client code or `VITE_` variables. They'll be added to `server/.env.example` when this is built.
- Sandbox in development, live only in production.
- The IPN endpoint is public (SSLCommerz can't sign in), so its verification _is_ its authentication. It's rate-limited, accepts only the fields it needs, and logs every rejected IPN.
- Money: SSLCommerz takes the amount as a decimal in the currency's main unit (e.g. `1250.00` BDT), so convert from our integer minor units at that single boundary. Store currency: **TBD** (SSLCommerz implies BDT).

## Data model changes

Added to [database.md](database.md):

```prisma
enum PaymentMethod {
  COD
  SSLCOMMERZ // planned; rejected by the API until implemented
}

enum PaymentStatus {
  PENDING
  PAID
  FAILED
  REFUNDED
}

model Order {
  // ...existing fields
  paymentMethod PaymentMethod @default(COD) @map("payment_method")
  paymentStatus PaymentStatus @default(PENDING) @map("payment_status")
  paidAt        DateTime?     @map("paid_at") @db.Timestamptz

  @@index([paymentStatus, status]) // e.g. delivered but unpaid COD orders
}
```

When SSLCommerz is built, a `Payment` table (one row per payment attempt: order id, `tran_id`, `val_id`, `bank_tran_id`, amount, status, raw validated response, timestamps) will hold gateway details, with `tran_id` and `val_id` unique. It isn't created now.

## API

Changes to [api.md](api.md):

| Endpoint                               | Change                                                                                                                     |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/orders`                  | Body gains optional `paymentMethod`, default `COD`. `SSLCOMMERZ` returns `400 PAYMENT_METHOD_UNAVAILABLE` until it's built |
| `PATCH /api/v1/admin/orders/:id`       | Body gains `paymentStatus` (admins may set `PAID` on a delivered COD order). Order status transitions as above             |
| `GET /api/v1/admin/orders`             | Gains a `paymentStatus` filter                                                                                             |
| `POST /api/v1/payments/sslcommerz/ipn` | **Planned.** Public, verified as above                                                                                     |

The customer can never set `paymentStatus`, `paidAt`, or any order status.

## Not yet decided

- COD delivery charges.
- Refund process and who triggers it.
- Automatic cancellation of unpaid SSLCommerz orders, and when.
- Store currency (SSLCommerz implies BDT).
- Whether to keep `PAID` as an order status (see the overlap note above).
