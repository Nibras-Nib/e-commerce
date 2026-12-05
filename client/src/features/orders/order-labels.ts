import type { OrderStatus, PaymentMethod, PaymentStatus } from '@ecommerce/shared';

/** Customer-facing wording for each order status (docs/ui.md, "My orders"). */
export const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING: 'Awaiting confirmation',
  PAID: 'Paid',
  PROCESSING: 'Confirmed',
  SHIPPED: 'On the way',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  PENDING: 'Not paid yet',
  PAID: 'Paid',
  FAILED: 'Payment failed',
  REFUNDED: 'Refunded',
};

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  COD: 'Cash on delivery',
  SSLCOMMERZ: 'Online payment',
};
