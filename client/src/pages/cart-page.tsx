import { useState } from 'react';
import type { JSX } from 'react';
import type { PlacedOrder } from '@ecommerce/shared';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/use-auth';
import { CartEmptyState } from '@/features/cart/cart-empty-state';
import { CartLineItem } from '@/features/cart/cart-line-item';
import { CartSummary } from '@/features/cart/cart-summary';
import { useCart } from '@/features/cart/use-cart';
import { OrderConfirmation } from '@/features/checkout/order-confirmation';
import { OrderForm } from '@/features/checkout/order-form';

const PAGE = 'mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6 md:pt-12 lg:px-8';
/** Signed-in customers can jump to their order history from the cart; guests have none. */
function MyOrdersLink(): JSX.Element {
  return (
    <Link
      to="/orders"
      className="text-sm whitespace-nowrap decoration-gold-deep underline-offset-[6px] hover:underline"
    >
      View my orders
    </Link>
  );
}

const COLUMNS = 'grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16';

/** The cart is the checkout: review the pieces, then place a cash-on-delivery order. */
export function CartPage(): JSX.Element {
  const { user } = useAuth();
  const { cart, status, errorMessage, setQuantity, remove, refresh } = useCart();
  const [placedOrder, setPlacedOrder] = useState<PlacedOrder | null>(null);

  async function handlePlaced(order: PlacedOrder): Promise<void> {
    setPlacedOrder(order);
    window.scrollTo({ top: 0 });
    // The cart is checked out on the server: reload it so the header count resets.
    await refresh();
  }

  if (placedOrder) {
    return (
      <div className={PAGE}>
        {user && (
          <div className="mb-8 flex justify-end">
            <MyOrdersLink />
          </div>
        )}
        <OrderConfirmation order={placedOrder} isGuest={!user} />
      </div>
    );
  }

  if (status === 'loading') {
    return (
      <div className={PAGE} aria-busy="true">
        <Skeleton className="h-10 w-48" />
        <div className={`${COLUMNS} mt-10`}>
          <div className="flex flex-col gap-6">
            {[0, 1].map((key) => (
              <div key={key} className="flex gap-5">
                <Skeleton className="aspect-[4/5] w-24 rounded-none" />
                <div className="flex flex-1 flex-col gap-3">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              </div>
            ))}
          </div>
          <Skeleton className="h-80 w-full" />
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div role="alert" className={`${PAGE} flex flex-col items-center gap-5 py-28 text-center`}>
        <p className="max-w-md text-muted-foreground">{errorMessage}</p>
        <Button variant="outline" className="rounded-full" onClick={() => void refresh()}>
          Try again
        </Button>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className={PAGE}>
        <h1 className="sr-only">Your cart</h1>
        {user && (
          <div className="flex justify-end">
            <MyOrdersLink />
          </div>
        )}
        <CartEmptyState />
      </div>
    );
  }

  return (
    <div className={PAGE}>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-heading text-4xl font-medium tracking-[-0.01em] md:text-5xl">
          Your cart
        </h1>
        {user && <MyOrdersLink />}
      </div>
      <div className={`${COLUMNS} mt-8`}>
        <div className="flex flex-col gap-8">
          <ul
            aria-label="Items in your cart"
            className="divide-y divide-border border-y border-border"
          >
            {cart.items.map((line) => (
              <CartLineItem
                key={line.id}
                line={line}
                onQuantityChange={setQuantity}
                onRemove={remove}
                onStale={refresh}
              />
            ))}
          </ul>
          <CartSummary cart={cart} />
        </div>

        <div className="lg:sticky lg:top-8 lg:self-start">
          <OrderForm
            defaultName={user?.name}
            defaultEmail={user?.email}
            canSubmit={cart.canCheckout}
            onPlaced={handlePlaced}
          />
        </div>
      </div>
    </div>
  );
}
