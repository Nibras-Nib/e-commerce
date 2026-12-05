import { z } from 'zod';

/** Most units of one size a single cart line can hold, whatever the stock. */
export const MAX_LINE_QUANTITY = 10;

const quantitySchema = z
  .number({ error: 'Enter a quantity' })
  .int('Enter a whole number')
  .min(1, 'Quantity must be at least 1')
  .max(MAX_LINE_QUANTITY, `You can add at most ${MAX_LINE_QUANTITY} of one size`);

/** `:itemId` on cart item routes. */
export const cartItemParamsSchema = z.object({
  itemId: z.uuid('Invalid cart item id'),
});
export type CartItemParams = z.infer<typeof cartItemParamsSchema>;

/** POST /cart/items. The same variant already in the cart has its quantity added. */
export const addCartItemBodySchema = z.object({
  variantId: z.uuid('Choose a size'),
  quantity: quantitySchema.default(1),
});
export type AddCartItemBody = z.infer<typeof addCartItemBodySchema>;
export type AddCartItemInput = z.input<typeof addCartItemBodySchema>;

/** PATCH /cart/items/:itemId. */
export const updateCartItemBodySchema = z.object({
  quantity: quantitySchema,
});
export type UpdateCartItemBody = z.infer<typeof updateCartItemBodySchema>;

/**
 * - `ok`: can be ordered as is.
 * - `exceeds-stock`: fewer are left than the line holds; lower the quantity to `maxQuantity`.
 * - `unavailable`: archived or sold out; remove it to place the order.
 */
export const cartLineStatusSchema = z.enum(['ok', 'exceeds-stock', 'unavailable']);
export type CartLineStatus = z.infer<typeof cartLineStatusSchema>;

export const cartLineSchema = z.object({
  id: z.uuid(),
  variantId: z.uuid(),
  productSlug: z.string(),
  productName: z.string(),
  imageUrl: z.string(),
  imageAlt: z.string(),
  size: z.string(),
  unitPriceCents: z.number().int(),
  quantity: z.number().int(),
  /** min(stock, MAX_LINE_QUANTITY); 0 when the line is unavailable. */
  maxQuantity: z.number().int().min(0),
  lineTotalCents: z.number().int(),
  status: cartLineStatusSchema,
});
export type CartLine = z.infer<typeof cartLineSchema>;

/** The active cart with server-computed totals. Unavailable lines don't count towards them. */
export const cartSchema = z.object({
  items: z.array(cartLineSchema),
  itemCount: z.number().int().min(0),
  subtotalCents: z.number().int().min(0),
  shippingCents: z.number().int().min(0),
  totalCents: z.number().int().min(0),
  /** True when the cart has items and every line is `ok`. */
  canCheckout: z.boolean(),
});
export type Cart = z.infer<typeof cartSchema>;
