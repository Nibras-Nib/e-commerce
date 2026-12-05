import type { JSX } from 'react';
import type { OrderDetail as OrderDetailData, OrderStatus } from '@ecommerce/shared';
import { Check } from 'lucide-react';
import { Link } from 'react-router';

import { formatOrderDate } from '@/lib/format-date';
import { formatPrice } from '@/lib/format-price';
import { cn } from '@/lib/utils';

import { paymentMethodLabels, paymentStatusLabels } from './order-labels';
import { OrderStatusBadge } from './order-status-badge';

type OrderDetailProps = { order: OrderDetailData };

/** The fulfilment steps a cash-on-delivery order moves through (docs/payments.md). */
const STEPS = ['Placed', 'Confirmed', 'On the way', 'Delivered'] as const;

/** How far along the steps an order is; PAID (online payment) still waits for confirmation. */
const STEP_REACHED: Record<Exclude<OrderStatus, 'CANCELLED'>, number> = {
  PENDING: 0,
  PAID: 0,
  PROCESSING: 1,
  SHIPPED: 2,
  DELIVERED: 3,
};

function OrderProgress({ status }: { status: OrderStatus }): JSX.Element {
  if (status === 'CANCELLED') {
    return (
      <p className="rounded-xl border border-border px-5 py-4 text-sm text-muted-foreground">
        This order was cancelled. Nothing is owed. If that's unexpected, contact us and quote the
        order number.
      </p>
    );
  }

  const reached = STEP_REACHED[status];
  return (
    <ol aria-label="Order progress" className="grid grid-cols-4 gap-2">
      {STEPS.map((step, index) => {
        const done = index <= reached;
        return (
          <li
            key={step}
            aria-current={index === reached ? 'step' : undefined}
            className="flex flex-col gap-2"
          >
            <span
              aria-hidden="true"
              className={cn('h-1 rounded-full', done ? 'bg-velvet' : 'bg-border')}
            />
            <span
              className={cn(
                'flex items-center gap-1 text-xs sm:text-sm',
                done ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {done && (
                <Check aria-hidden="true" className="hidden size-3.5 text-velvet sm:block" />
              )}
              {step}
              <span className="sr-only">{done ? ' (done)' : ' (not yet)'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** One of the customer's orders: progress, items, delivery details and payment. */
export function OrderDetail({ order }: OrderDetailProps): JSX.Element {
  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="font-heading text-4xl font-medium tabular-nums md:text-5xl">
            Order {order.orderNumber}
          </h1>
          <OrderStatusBadge status={order.status} className="text-sm" />
        </div>
        <p className="text-muted-foreground">
          Placed on <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time>
        </p>
        <div className="mt-2">
          <OrderProgress status={order.status} />
        </div>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16">
        <section aria-labelledby="order-items-heading">
          <h2 id="order-items-heading" className="text-sm font-medium">
            Items
          </h2>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {order.items.map((item, index) => (
              <li key={`${item.productName}-${item.size}-${index}`} className="flex gap-4 py-5">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt=""
                    className="aspect-[4/5] w-16 shrink-0 bg-muted object-cover"
                  />
                ) : (
                  <span aria-hidden="true" className="aspect-[4/5] w-16 shrink-0 bg-muted" />
                )}
                <div className="flex min-w-0 flex-1 items-start justify-between gap-4">
                  <div className="min-w-0">
                    {item.productSlug ? (
                      <Link
                        to={`/products/${item.productSlug}`}
                        className="font-heading text-lg leading-snug decoration-gold-deep underline-offset-4 hover:underline"
                      >
                        {item.productName}
                      </Link>
                    ) : (
                      <p className="font-heading text-lg leading-snug">{item.productName}</p>
                    )}
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      Size {item.size}
                      <span className="mx-2 text-border" aria-hidden="true">
                        |
                      </span>
                      <span className="tabular-nums">
                        {item.quantity} × {formatPrice(item.unitPriceCents)}
                      </span>
                    </p>
                  </div>
                  <p className="shrink-0 tabular-nums">{formatPrice(item.lineTotalCents)}</p>
                </div>
              </li>
            ))}
          </ul>

          <section aria-labelledby="delivery-heading" className="mt-10">
            <h2 id="delivery-heading" className="text-sm font-medium">
              Delivery details
            </h2>
            <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[8rem_1fr]">
              <dt className="text-muted-foreground">Name</dt>
              <dd>{order.contactName}</dd>
              <dt className="text-muted-foreground">Phone</dt>
              <dd className="tabular-nums">{order.contactPhone}</dd>
              {order.contactEmail && (
                <>
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="break-words">{order.contactEmail}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Address</dt>
              <dd className="whitespace-pre-line">{order.shippingAddress}</dd>
              {order.customerNote && (
                <>
                  <dt className="text-muted-foreground">Your note</dt>
                  <dd className="whitespace-pre-line">{order.customerNote}</dd>
                </>
              )}
            </dl>
          </section>
        </section>

        <section
          aria-labelledby="payment-heading"
          className="self-start rounded-2xl bg-velvet px-6 py-6 text-gold-soft sm:px-8 lg:sticky lg:top-8"
        >
          <h2 id="payment-heading" className="sr-only">
            Payment
          </h2>
          <dl className="flex flex-col gap-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-gold-soft/75">Subtotal</dt>
              <dd className="tabular-nums">{formatPrice(order.subtotalCents)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-gold-soft/75">Delivery</dt>
              <dd>{order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-gold-soft/75">Payment method</dt>
              <dd>{paymentMethodLabels[order.paymentMethod]}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-gold-soft/75">Payment status</dt>
              <dd>
                {paymentStatusLabels[order.paymentStatus]}
                {order.paidAt && (
                  <span className="text-gold-soft/75">
                    {' '}
                    on <time dateTime={order.paidAt}>{formatOrderDate(order.paidAt)}</time>
                  </span>
                )}
              </dd>
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-4 border-t border-gold-soft/20 pt-4">
              <dt className="text-base">Total</dt>
              <dd className="font-heading text-3xl font-medium text-gold tabular-nums">
                {formatPrice(order.totalCents)}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
