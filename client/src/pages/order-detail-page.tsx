import type { JSX } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OrderDetail } from '@/features/orders/order-detail';
import { useMyOrder } from '@/features/orders/use-my-order';

const PAGE = 'mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6 md:pt-10 lg:px-8';

/** A positive whole number from the URL, or null for anything else. */
function readOrderNumber(raw: string | undefined): number | null {
  const value = Number(raw);
  return Number.isInteger(value) && value >= 1 ? value : null;
}

export function OrderDetailPage(): JSX.Element {
  const { orderNumber } = useParams();
  const state = useMyOrder(readOrderNumber(orderNumber));

  return (
    <div className={PAGE}>
      <Link
        to="/orders"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground decoration-gold-deep underline-offset-[6px] hover:text-foreground hover:underline"
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        Back to my orders
      </Link>

      <div className="mt-6">
        {state.status === 'loading' && (
          <div aria-busy="true" className="flex flex-col gap-4">
            <Skeleton className="h-12 w-64" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-6 h-64 w-full" />
          </div>
        )}

        {state.status === 'not-found' && (
          <div className="flex flex-col items-center gap-5 py-24 text-center">
            <p className="font-heading text-3xl">We couldn't find that order.</p>
            <p className="max-w-sm text-muted-foreground">
              It may belong to a different account. Your orders are all listed on My orders.
            </p>
            <Button asChild className="rounded-full">
              <Link to="/orders">See my orders</Link>
            </Button>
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

        {state.status === 'success' && <OrderDetail order={state.order} />}
      </div>
    </div>
  );
}
