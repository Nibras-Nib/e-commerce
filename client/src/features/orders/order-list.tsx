import type { JSX } from 'react';
import type { OrderList as OrderListData } from '@ecommerce/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

import { Pagination, PaginationContent, PaginationItem } from '@/components/ui/pagination';
import { formatOrderDate } from '@/lib/format-date';
import { formatPrice } from '@/lib/format-price';
import { cn } from '@/lib/utils';

import { paymentMethodLabels } from './order-labels';
import { OrderStatusBadge } from './order-status-badge';

type OrderListProps = {
  list: OrderListData;
  hrefFor: (page: number) => string;
};

const STEP_LINK =
  'inline-flex h-10 items-center gap-1 rounded-full px-3 text-sm outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/60';

/** The customer's orders, newest first. Each row opens the order. */
export function OrderList({ list, hrefFor }: OrderListProps): JSX.Element {
  const totalPages = Math.max(1, Math.ceil(list.total / list.pageSize));

  return (
    <>
      <ul aria-label="Your orders" className="divide-y divide-border border-y border-border">
        {list.items.map((order) => {
          const pieces = order.itemCount === 1 ? '1 piece' : `${order.itemCount} pieces`;
          return (
            <li key={order.orderNumber}>
              <Link
                to={`/orders/${order.orderNumber}`}
                className="group grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 py-5 outline-none focus-visible:bg-accent sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:py-6"
              >
                <div className="min-w-0">
                  <p className="font-heading text-xl tabular-nums decoration-gold-deep underline-offset-4 group-hover:underline">
                    Order {order.orderNumber}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time>
                    <span className="mx-2 text-border" aria-hidden="true">
                      |
                    </span>
                    {pieces}
                    <span className="mx-2 text-border" aria-hidden="true">
                      |
                    </span>
                    {paymentMethodLabels[order.paymentMethod]}
                  </p>
                </div>
                <p className="text-right tabular-nums sm:order-last sm:min-w-28">
                  {formatPrice(order.totalCents)}
                </p>
                <OrderStatusBadge
                  status={order.status}
                  className="justify-self-start sm:justify-self-end"
                />
              </Link>
            </li>
          );
        })}
      </ul>

      {totalPages > 1 && (
        <Pagination aria-label="Order pages" className="mt-10">
          <PaginationContent className="gap-4">
            <PaginationItem>
              {list.page > 1 ? (
                <Link to={hrefFor(list.page - 1)} className={STEP_LINK} rel="prev">
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  Newer
                </Link>
              ) : (
                <span className={cn(STEP_LINK, 'pointer-events-none text-muted-foreground/50')}>
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  Newer
                </span>
              )}
            </PaginationItem>
            <PaginationItem>
              <span className="text-sm text-muted-foreground tabular-nums">
                Page {list.page} of {totalPages}
              </span>
            </PaginationItem>
            <PaginationItem>
              {list.page < totalPages ? (
                <Link to={hrefFor(list.page + 1)} className={STEP_LINK} rel="next">
                  Older
                  <ChevronRight aria-hidden="true" className="size-4" />
                </Link>
              ) : (
                <span className={cn(STEP_LINK, 'pointer-events-none text-muted-foreground/50')}>
                  Older
                  <ChevronRight aria-hidden="true" className="size-4" />
                </span>
              )}
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </>
  );
}
