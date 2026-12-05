import type { JSX } from 'react';
import type { OrderStatus, PaymentStatus } from '@ecommerce/shared';

import { cn } from '@/lib/utils';

import { adminOrderStatusLabels, adminPaymentStatusLabels } from './order-labels';

const PILL = 'inline-flex items-center rounded-full border px-2 py-0.5 text-xs whitespace-nowrap';

/**
 * Same colour logic as the storefront: pending is gold (it needs a call), work in progress is a
 * velvet outline, delivered is filled (done), cancelled is muted and struck through.
 */
const ORDER_TONE: Record<OrderStatus, string> = {
  PENDING: 'border-gold-deep/60 bg-gold-soft/30 text-gold-deep',
  PAID: 'border-velvet/40 text-velvet',
  PROCESSING: 'border-velvet/40 text-velvet',
  SHIPPED: 'border-velvet/40 text-velvet',
  DELIVERED: 'border-velvet bg-velvet text-gold-soft',
  CANCELLED: 'border-border text-muted-foreground line-through decoration-1',
};

export function AdminOrderStatusBadge({ status }: { status: OrderStatus }): JSX.Element {
  return <span className={cn(PILL, ORDER_TONE[status])}>{adminOrderStatusLabels[status]}</span>;
}

type PaymentBadgeProps = {
  paymentStatus: PaymentStatus;
  /** Delivered but unpaid means cash still has to be reconciled: shown as a warning. */
  needsCash?: boolean;
};

const PAYMENT_TONE: Record<PaymentStatus, string> = {
  PENDING: 'border-border text-muted-foreground',
  PAID: 'border-transparent bg-gold-soft/70 text-velvet-deep',
  FAILED: 'border-destructive/40 text-destructive',
  REFUNDED: 'border-border text-muted-foreground',
};

export function PaymentStatusBadge({ paymentStatus, needsCash }: PaymentBadgeProps): JSX.Element {
  return (
    <span
      className={cn(
        PILL,
        PAYMENT_TONE[paymentStatus],
        needsCash && 'border-gold-deep/60 text-gold-deep',
      )}
    >
      {needsCash ? 'Cash due' : adminPaymentStatusLabels[paymentStatus]}
    </span>
  );
}
