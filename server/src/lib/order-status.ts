import type { OrderStatus, PaymentMethod, PaymentStatus } from '@ecommerce/shared';

/**
 * The order status changes an admin may make (docs/payments.md). `PENDING → PAID` is missing on
 * purpose: only a verified SSLCommerz IPN can do that. Delivered and cancelled orders are final.
 */
const ADMIN_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['PROCESSING', 'CANCELLED'],
  PAID: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

/** Statuses an admin can move an order to from `status`, in the order the UI offers them. */
export function allowedNextStatuses(status: OrderStatus): OrderStatus[] {
  return [...ADMIN_TRANSITIONS[status]];
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ADMIN_TRANSITIONS[from].includes(to);
}

type PaymentState = {
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
};

/**
 * An admin records cash collected only for a delivered COD order that isn't paid yet. Online
 * (SSLCommerz) payments are marked paid by a verified IPN, never by hand.
 */
export function canMarkPaid(order: PaymentState): boolean {
  return (
    order.paymentMethod === 'COD' &&
    order.status === 'DELIVERED' &&
    order.paymentStatus === 'PENDING'
  );
}
