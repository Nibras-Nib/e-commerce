import type { JSX } from 'react';
import { useSearchParams } from 'react-router';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OrderList } from '@/features/orders/order-list';
import { OrdersEmptyState } from '@/features/orders/orders-empty-state';
import { useMyOrders } from '@/features/orders/use-my-orders';

const PAGE = 'mx-auto max-w-4xl px-4 pt-8 pb-20 sm:px-6 md:pt-12 lg:px-8';

function readPage(raw: string | null): number {
  const page = Number(raw);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

function pageHref(page: number): string {
  return page > 1 ? `/orders?page=${page}` : '/orders';
}

/** The signed-in customer's order history, newest first. */
export function MyOrdersPage(): JSX.Element {
  const [searchParams] = useSearchParams();
  const page = readPage(searchParams.get('page'));
  const state = useMyOrders(page);

  return (
    <div className={PAGE}>
      <h1 className="font-heading text-4xl font-medium tracking-[-0.01em] md:text-5xl">
        My orders
      </h1>

      <div className="mt-8">
        {state.status === 'loading' && (
          <div aria-busy="true" className="flex flex-col gap-3">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-20 w-full" />
            ))}
          </div>
        )}

        {state.status === 'error' && (
          <div role="alert" className="flex flex-col items-center gap-5 py-20 text-center">
            <p className="max-w-md text-muted-foreground">{state.message}</p>
            <Button variant="outline" className="rounded-full" onClick={state.retry}>
              Try again
            </Button>
          </div>
        )}

        {state.status === 'success' &&
          (state.list.items.length === 0 ? (
            <OrdersEmptyState firstPageHref={state.list.total > 0 ? pageHref(1) : undefined} />
          ) : (
            <OrderList list={state.list} hrefFor={pageHref} />
          ))}
      </div>
    </div>
  );
}
