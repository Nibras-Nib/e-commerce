import type { JSX } from 'react';
import type { OrderStatus } from '@ecommerce/shared';

import { cn } from '@/lib/utils';

import { orderStatusLabels } from './order-labels';

type OrderStatusBadgeProps = { status: OrderStatus; className?: string };

const TONE: Record<OrderStatus, string> = {
  PENDING: 'border-gold-deep/50 text-gold-deep',
  PAID: 'border-velvet/40 text-velvet',
  PROCESSING: 'border-velvet/40 text-velvet',
  SHIPPED: 'border-velvet/40 text-velvet',
  DELIVERED: 'border-velvet bg-velvet text-gold-soft',
  CANCELLED: 'border-border text-muted-foreground line-through decoration-1',
};

/** A small pill naming where the order is. Only "Delivered" is filled, so it reads as done. */
export function OrderStatusBadge({ status, className }: OrderStatusBadgeProps): JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs whitespace-nowrap',
        TONE[status],
        className,
      )}
    >
      {orderStatusLabels[status]}
    </span>
  );
}
