import type { JSX } from 'react';
import type { PlacedOrder } from '@ecommerce/shared';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import { formatPrice } from '@/lib/format-price';

type OrderConfirmationProps = {
  order: PlacedOrder;
  /** Guests can't reopen an order later, so they get the "note it down" nudge and a signup link. */
  isGuest: boolean;
};

/** Shown once, right after the order is placed. The order number is the thing to keep. */
export function OrderConfirmation({ order, isGuest }: OrderConfirmationProps): JSX.Element {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-10">
      <div className="flex flex-col gap-3 text-center">
        <h1 className="font-heading text-4xl font-medium md:text-5xl">
          Thank you. Your order is in.
        </h1>
        <p className="text-muted-foreground">
          We'll call <span className="text-foreground tabular-nums">{order.contactPhone}</span> to
          confirm it before we ship.
        </p>
      </div>

      <section
        aria-labelledby="order-number-heading"
        className="flex flex-col items-center gap-2 rounded-2xl bg-velvet px-6 py-10 text-center text-gold-soft"
      >
        <h2 id="order-number-heading" className="text-sm text-gold-soft/75">
          Your order number
        </h2>
        <p className="font-heading text-6xl font-medium text-gold tabular-nums md:text-7xl">
          {order.orderNumber}
        </p>
        <p className="max-w-sm text-sm text-gold-soft/75">
          {isGuest
            ? 'Note it down. Quote it if you contact us, as you won’t be able to look this order up later.'
            : 'Quote it if you contact us. You can follow it from your account at any time.'}
        </p>
      </section>

      <section aria-labelledby="order-items-heading">
        <h2 id="order-items-heading" className="text-sm font-medium">
          What you ordered
        </h2>
        <ul className="mt-3 divide-y divide-border border-y border-border">
          {order.items.map((item) => (
            <li
              key={`${item.productName}-${item.size}`}
              className="flex justify-between gap-4 py-3 text-sm"
            >
              <span>
                {item.productName}, size {item.size}
                <span className="text-muted-foreground"> × {item.quantity}</span>
              </span>
              <span className="tabular-nums">
                {formatPrice(item.unitPriceCents * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Delivery</dt>
            <dd>{order.shippingCents === 0 ? 'Free' : formatPrice(order.shippingCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Pay on delivery</dt>
            <dd className="font-heading text-xl tabular-nums">{formatPrice(order.totalCents)}</dd>
          </div>
        </dl>
      </section>

      <div className="flex flex-col items-center gap-4 text-center">
        <div className="flex flex-wrap justify-center gap-3">
          {!isGuest && (
            <Button asChild variant="outline" className="rounded-full">
              <Link to={`/orders/${order.orderNumber}`}>Track this order</Link>
            </Button>
          )}
          <Button asChild className="rounded-full">
            <Link to="/products">Keep shopping</Link>
          </Button>
        </div>
        {isGuest && (
          <p className="text-sm text-muted-foreground">
            <Link to="/signup" className="text-foreground underline underline-offset-4">
              Create an account
            </Link>{' '}
            to see your future orders in one place.
          </p>
        )}
      </div>
    </div>
  );
}
