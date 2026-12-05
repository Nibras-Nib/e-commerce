import { z } from 'zod';

import { paginated } from './api.js';

export const orderStatusSchema = z.enum([
  'PENDING',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const paymentMethodSchema = z.enum(['COD', 'SSLCOMMERZ']);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

/** A Bangladeshi mobile number in its local form: 01 + operator digit 3–9 + 8 digits. */
const LOCAL_MOBILE = /^01[3-9]\d{8}$/;

/**
 * Accepts `01XXXXXXXXX`, `+8801XXXXXXXXX` or `8801XXXXXXXXX`, with spaces, dashes or
 * brackets anywhere, and normalizes to the 11-digit local form the support team dials.
 */
export const phoneSchema = z
  .string({ error: 'Enter your phone number' })
  .trim()
  .min(1, 'Enter your phone number')
  .transform((value) => value.replace(/[\s()-]/g, '').replace(/^\+?880/, '0'))
  .pipe(
    z.string().regex(LOCAL_MOBILE, 'Enter a valid Bangladeshi mobile number, e.g. 01712345678'),
  );

/** An optional text field: blank input counts as not given. */
function optionalText(
  max: number,
  tooLong: string,
): z.ZodType<string | undefined, string | undefined> {
  return z
    .string()
    .trim()
    .max(max, tooLong)
    .optional()
    .transform((value) => (value ? value : undefined));
}

/** The order form on the cart page. Prices and totals are never accepted: the server computes them. */
export const placeOrderBodySchema = z.object({
  name: z
    .string({ error: 'Enter your name' })
    .trim()
    .min(1, 'Enter your name')
    .max(100, 'Enter a shorter name'),
  phone: phoneSchema,
  email: z
    .string()
    .trim()
    .max(254, 'Enter a shorter email')
    .optional()
    .transform((value) => (value ? value : undefined))
    .pipe(z.email('Enter a valid email').optional()),
  address: z
    .string({ error: 'Enter your delivery address' })
    .trim()
    .min(5, 'Enter your full delivery address')
    .max(500, 'Enter a shorter address'),
  note: optionalText(500, 'Keep the note under 500 characters'),
  paymentMethod: paymentMethodSchema.default('COD'),
});
export type PlaceOrderBody = z.infer<typeof placeOrderBodySchema>;
export type PlaceOrderInput = z.input<typeof placeOrderBodySchema>;

export const placedOrderItemSchema = z.object({
  productName: z.string(),
  size: z.string(),
  unitPriceCents: z.number().int(),
  quantity: z.number().int(),
});
export type PlacedOrderItem = z.infer<typeof placedOrderItemSchema>;

/** What a shopper sees once, right after placing an order (guests can't reopen it). */
export const placedOrderSchema = z.object({
  orderNumber: z.number().int(),
  status: orderStatusSchema,
  paymentMethod: paymentMethodSchema,
  contactPhone: z.string(),
  items: z.array(placedOrderItemSchema),
  subtotalCents: z.number().int(),
  shippingCents: z.number().int(),
  totalCents: z.number().int(),
});
export type PlacedOrder = z.infer<typeof placedOrderSchema>;

export const paymentStatusSchema = z.enum(['PENDING', 'PAID', 'FAILED', 'REFUNDED']);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const ORDER_PAGE_SIZE_DEFAULT = 10;
export const ORDER_PAGE_SIZE_MAX = 48;

/** Query string of `GET /api/v1/orders`. Values arrive as strings, so numbers are coerced. */
export const orderListQuerySchema = z.object({
  page: z.coerce.number<string | number>().int().min(1).default(1),
  pageSize: z.coerce
    .number<string | number>()
    .int()
    .min(1)
    .max(ORDER_PAGE_SIZE_MAX)
    .default(ORDER_PAGE_SIZE_DEFAULT),
});
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;
export type OrderListQueryInput = z.input<typeof orderListQuerySchema>;

/** Route params of `GET /api/v1/orders/:orderNumber`. Customers see orders by number, not id. */
export const orderNumberParamsSchema = z.object({
  orderNumber: z.coerce
    .number<string | number>({ error: 'Invalid order number' })
    .int('Invalid order number')
    .min(1, 'Invalid order number'),
});
export type OrderNumberParams = z.infer<typeof orderNumberParamsSchema>;

/** One row of the customer's order history. */
export const orderSummarySchema = z.object({
  orderNumber: z.number().int(),
  createdAt: z.iso.datetime(),
  status: orderStatusSchema,
  paymentMethod: paymentMethodSchema,
  paymentStatus: paymentStatusSchema,
  totalCents: z.number().int(),
  /** Units across all lines. */
  itemCount: z.number().int(),
});
export type OrderSummary = z.infer<typeof orderSummarySchema>;

export const orderListSchema = paginated(orderSummarySchema);
export type OrderList = z.infer<typeof orderListSchema>;

export const orderDetailItemSchema = z.object({
  productName: z.string(),
  size: z.string(),
  unitPriceCents: z.number().int(),
  quantity: z.number().int(),
  lineTotalCents: z.number().int(),
  /** Set only while the piece is still for sale, so the line can link back to it. */
  productSlug: z.string().nullable(),
  imageUrl: z.string().nullable(),
});
export type OrderDetailItem = z.infer<typeof orderDetailItemSchema>;

/** One of the customer's own orders. The internal support note is never included. */
export const orderDetailSchema = z.object({
  orderNumber: z.number().int(),
  createdAt: z.iso.datetime(),
  status: orderStatusSchema,
  paymentMethod: paymentMethodSchema,
  paymentStatus: paymentStatusSchema,
  paidAt: z.iso.datetime().nullable(),
  contactName: z.string(),
  contactPhone: z.string(),
  contactEmail: z.string().nullable(),
  shippingAddress: z.string(),
  customerNote: z.string().nullable(),
  items: z.array(orderDetailItemSchema),
  subtotalCents: z.number().int(),
  shippingCents: z.number().int(),
  totalCents: z.number().int(),
});
export type OrderDetail = z.infer<typeof orderDetailSchema>;
