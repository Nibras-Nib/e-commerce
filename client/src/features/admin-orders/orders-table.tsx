import type { JSX } from 'react';
import type { AdminOrderSummary } from '@ecommerce/shared';
import { Link, useNavigate } from 'react-router';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime } from '@/lib/format-date';
import { formatPrice } from '@/lib/format-price';

import { adminPaymentMethodLabels } from './order-labels';
import { AdminOrderStatusBadge, PaymentStatusBadge } from './status-badges';

type OrdersTableProps = { orders: AdminOrderSummary[] };

/**
 * Every order with its customer, total, payment and status. The order number is the link (so
 * keyboard and middle-click work); clicking anywhere else on the row opens it too.
 */
export function OrdersTable({ orders }: OrdersTableProps): JSX.Element {
  const navigate = useNavigate();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-24">Order</TableHead>
          <TableHead>Placed</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead className="text-right">Items</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead>Payment</TableHead>
          <TableHead>Payment status</TableHead>
          <TableHead>Order status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => {
          const href = `/admin/orders/${order.orderNumber}`;
          const needsCash = order.status === 'DELIVERED' && order.paymentStatus === 'PENDING';
          return (
            <TableRow
              key={order.orderNumber}
              onClick={() => void navigate(href)}
              className="cursor-pointer"
            >
              <TableCell>
                <Link
                  to={href}
                  onClick={(event) => event.stopPropagation()}
                  className="font-medium tabular-nums underline-offset-4 hover:underline"
                >
                  #{order.orderNumber}
                </Link>
              </TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground tabular-nums">
                {formatDateTime(order.createdAt)}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <span className="max-w-[18ch] truncate">{order.contactName}</span>
                  {order.isGuest ? (
                    <span className="rounded border px-1 text-[0.7rem] text-muted-foreground">
                      Guest
                    </span>
                  ) : null}
                </div>
                <a
                  href={`tel:${order.contactPhone}`}
                  onClick={(event) => event.stopPropagation()}
                  className="text-xs text-muted-foreground tabular-nums hover:text-foreground"
                >
                  {order.contactPhone}
                </a>
              </TableCell>
              <TableCell className="text-right tabular-nums">{order.itemCount}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {formatPrice(order.totalCents)}
              </TableCell>
              <TableCell className="whitespace-nowrap">
                {adminPaymentMethodLabels[order.paymentMethod]}
              </TableCell>
              <TableCell>
                <PaymentStatusBadge paymentStatus={order.paymentStatus} needsCash={needsCash} />
              </TableCell>
              <TableCell>
                <AdminOrderStatusBadge status={order.status} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
