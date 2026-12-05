import { z } from 'zod';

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
