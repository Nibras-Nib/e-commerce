import type { JSX } from 'react';
import { orderNumberParamsSchema } from '@ecommerce/shared';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { OrderAdminDetail } from '@/features/admin-orders/order-admin-detail';
import { useAdminOrder } from '@/features/admin-orders/use-admin-orders';

function BackLink(): JSX.Element {
  return (
    <Link
      to="/admin/orders"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      All orders
    </Link>
  );
}

function OrderDetailContent({ orderNumber }: { orderNumber: number }): JSX.Element {
  const order = useAdminOrder(orderNumber);

  if (order.status === 'loading') {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (order.status === 'error') {
    const missing = order.error.status === 404;
    return (
      <div role="alert" className="rounded-lg border p-6 text-sm">
        <p>{missing ? `There's no order #${orderNumber}.` : order.error.message}</p>
        {missing ? null : (
          <Button variant="outline" size="sm" className="mt-3" onClick={order.reload}>
            Try again
          </Button>
        )}
      </div>
    );
  }

  return (
    <>
      <header>
        <h1 className="font-heading text-3xl tabular-nums">Order #{order.data.orderNumber}</h1>
      </header>
      <OrderAdminDetail
        key={order.data.supportNote ?? ''}
        order={order.data}
        onUpdated={order.replace}
        onStale={order.reload}
      />
    </>
  );
}

export function AdminOrderDetailPage(): JSX.Element {
  const params = useParams();
  const parsed = orderNumberParamsSchema.safeParse(params);

  return (
    <div className="flex flex-col gap-6">
      <BackLink />
      {parsed.success ? (
        <OrderDetailContent orderNumber={parsed.data.orderNumber} />
      ) : (
        <p role="alert" className="text-sm">
          That isn&apos;t a valid order number.
        </p>
      )}
    </div>
  );
}
