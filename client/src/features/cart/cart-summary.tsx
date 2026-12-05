import type { JSX } from 'react';
import type { Cart } from '@ecommerce/shared';

import { formatPrice } from '@/lib/format-price';

type CartSummaryProps = { cart: Cart };

/**
 * The totals, set on a velvet tray. Every number is the server's: the client never adds up
 * prices. Unavailable lines are already left out of the totals by the server.
 */
export function CartSummary({ cart }: CartSummaryProps): JSX.Element {
  const pieces = cart.itemCount === 1 ? '1 piece' : `${cart.itemCount} pieces`;

  return (
    <section
      aria-labelledby="summary-heading"
      className="rounded-2xl bg-velvet px-6 py-6 text-gold-soft sm:px-8"
    >
      <h2 id="summary-heading" className="sr-only">
        Order summary
      </h2>
      <dl className="flex flex-col gap-2.5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-gold-soft/75">Subtotal ({pieces})</dt>
          <dd className="tabular-nums">{formatPrice(cart.subtotalCents)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-gold-soft/75">Delivery</dt>
          <dd>{cart.shippingCents === 0 ? 'Free' : formatPrice(cart.shippingCents)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-gold-soft/75">Payment</dt>
          <dd>Cash on delivery</dd>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-4 border-t border-gold-soft/20 pt-4">
          <dt className="text-base">Total</dt>
          <dd
            aria-live="polite"
            className="font-heading text-3xl font-medium text-gold tabular-nums"
          >
            {formatPrice(cart.totalCents)}
          </dd>
        </div>
      </dl>
    </section>
  );
}
