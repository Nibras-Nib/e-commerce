import type { JSX } from 'react';
import { adminOrderListQuerySchema } from '@ecommerce/shared';
import type { AdminOrderListQueryInput } from '@ecommerce/shared';
import { useSearchParams } from 'react-router';

import { TablePager } from '@/components/admin/table-pager';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OrderFilters } from '@/features/admin-orders/order-filters';
import type { OrderView } from '@/features/admin-orders/order-views';
import { OrdersTable } from '@/features/admin-orders/orders-table';
import { useAdminOrders } from '@/features/admin-orders/use-admin-orders';

/** The URL is the source of truth for filters, so a view can be bookmarked or shared. */
function readQuery(params: URLSearchParams): AdminOrderListQueryInput {
  const parsed = adminOrderListQuerySchema.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : {};
}

export function AdminOrdersPage(): JSX.Element {
  const [params, setParams] = useSearchParams();
  const query = readQuery(params);
  const orders = useAdminOrders(query);

  function update(next: AdminOrderListQueryInput): void {
    const search = new URLSearchParams();
    for (const [name, value] of Object.entries(next)) {
      if (value === undefined || value === '' || (name === 'sort' && value === 'newest')) continue;
      if (name === 'page' && Number(value) <= 1) continue;
      if (name === 'pageSize') continue;
      search.set(name, String(value));
    }
    setParams(search);
  }

  function changeView(view: OrderView): void {
    update({ ...view.filters, q: query.q });
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-heading text-3xl">Orders</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every order, from guests and customers. Open one to call the customer and move it along.
          </p>
        </div>
        {orders.status === 'success' ? (
          <p className="text-sm text-muted-foreground tabular-nums">
            {orders.data.total} {orders.data.total === 1 ? 'order' : 'orders'}
          </p>
        ) : null}
      </header>

      <OrderFilters
        key={query.q ?? ''}
        query={query}
        onViewChange={changeView}
        onSearch={(q) => update({ ...query, q, page: 1 })}
      />

      {orders.status === 'loading' ? (
        <div aria-busy="true" className="flex flex-col gap-2">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      ) : null}

      {orders.status === 'error' ? (
        <div role="alert" className="rounded-lg border p-6 text-sm">
          <p>{orders.error.message}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={orders.reload}>
            Try again
          </Button>
        </div>
      ) : null}

      {orders.status === 'success' ? (
        orders.data.items.length === 0 ? (
          <div className="rounded-lg border border-dashed p-10 text-center text-sm">
            <p className="font-medium">No orders match.</p>
            <p className="mt-1 text-muted-foreground">
              {query.q || query.status || query.paymentStatus
                ? 'Try another view or clear the search.'
                : 'Orders appear here as soon as customers place them.'}
            </p>
            {query.q || query.status || query.paymentStatus ? (
              <Button variant="outline" size="sm" className="mt-4" onClick={() => update({})}>
                Show all orders
              </Button>
            ) : null}
          </div>
        ) : (
          <div>
            <div className="rounded-lg border">
              <OrdersTable orders={orders.data.items} />
            </div>
            <TablePager
              page={orders.data.page}
              pageSize={orders.data.pageSize}
              total={orders.data.total}
              onPageChange={(page) => update({ ...query, page })}
            />
          </div>
        )
      ) : null}
    </div>
  );
}
