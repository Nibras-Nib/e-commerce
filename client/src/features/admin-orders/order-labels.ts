import type { OrderStatus, PaymentMethod, PaymentStatus } from '@ecommerce/shared';

/**
 * Staff wording: the plain status names support uses on calls. The storefront has its own,
 * friendlier labels for customers.
 */
export const adminOrderStatusLabels: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  PAID: 'Paid online',
  PROCESSING: 'Processing',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export const adminPaymentStatusLabels: Record<PaymentStatus, string> = {
  PENDING: 'Not paid',
  PAID: 'Paid',
  FAILED: 'Failed',
  REFUNDED: 'Refunded',
};

export const adminPaymentMethodLabels: Record<PaymentMethod, string> = {
  COD: 'Cash on delivery',
  SSLCOMMERZ: 'Online',
};

/** The button that moves an order to each status. */
export const statusActionLabels: Record<OrderStatus, string> = {
  PENDING: 'Back to pending',
  PAID: 'Mark paid',
  PROCESSING: 'Start processing',
  SHIPPED: 'Mark shipped',
  DELIVERED: 'Mark delivered',
  CANCELLED: 'Cancel order',
};
