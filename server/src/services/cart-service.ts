import { MAX_LINE_QUANTITY } from '@ecommerce/shared';
import type { AddCartItemBody, Cart, CartLine, CartLineStatus } from '@ecommerce/shared';

import { Prisma } from '../generated/prisma/client.js';
import { createGuestToken, hashGuestToken } from '../lib/cart-token.js';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import type { CartRow, Db, VariantStockRow } from '../models/cart-model.js';
import {
  createCart,
  deleteOwnedCartItem,
  findActiveCart,
  findCartByGuestHash,
  findCartById,
  findCartItemQuantity,
  findOwnedCartItem,
  findVariantStock,
  incrementCartItem,
  setCartItemQuantityByVariant,
  setCartStatus,
  updateOwnedCartItemQuantity,
} from '../models/cart-model.js';
import type { CartOwner } from '../types/cart-owner.js';

/** Shown if a product has no card image yet, so the cart never shows a broken image. */
const FALLBACK_IMAGE = { url: '/favicon.svg', alt: 'Jewelt' };

/** No shipping rules yet: delivery is free until they exist (docs/database.md). */
const SHIPPING_CENTS = 0;

export const EMPTY_CART: Cart = {
  items: [],
  itemCount: 0,
  subtotalCents: 0,
  shippingCents: 0,
  totalCents: 0,
  canCheckout: false,
};

/** How many of a variant one cart line may hold: its stock, capped at MAX_LINE_QUANTITY. */
export function maxQuantityFor(variant: Pick<VariantStockRow, 'stock' | 'product'>): number {
  if (!variant.product.isActive) return 0;
  return Math.max(0, Math.min(variant.stock, MAX_LINE_QUANTITY));
}

function lineStatus(quantity: number, maxQuantity: number): CartLineStatus {
  if (maxQuantity === 0) return 'unavailable';
  return quantity > maxQuantity ? 'exceeds-stock' : 'ok';
}

/**
 * Maps a cart row to the public cart. Prices come from the current variant and product, totals
 * skip unavailable lines, and exact stock never leaves the server beyond `maxQuantity` (≤ 10).
 */
export function toCart(row: CartRow): Cart {
  const items: CartLine[] = row.items.map((item) => {
    const { variant } = item;
    const { product } = variant;
    const image = product.images[0] ?? FALLBACK_IMAGE;
    const unitPriceCents = variant.priceOverrideCents ?? product.priceCents;
    const maxQuantity = maxQuantityFor(variant);
    return {
      id: item.id,
      variantId: item.variantId,
      productSlug: product.slug,
      productName: product.name,
      imageUrl: image.url,
      imageAlt: image.alt,
      size: variant.size,
      unitPriceCents,
      quantity: item.quantity,
      maxQuantity,
      lineTotalCents: unitPriceCents * item.quantity,
      status: lineStatus(item.quantity, maxQuantity),
    };
  });

  const counted = items.filter((item) => item.status !== 'unavailable');
  const subtotalCents = counted.reduce((sum, item) => sum + item.lineTotalCents, 0);
  const shippingCents = counted.length > 0 ? SHIPPING_CENTS : 0;

  return {
    items,
    itemCount: counted.reduce((sum, item) => sum + item.quantity, 0),
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
    canCheckout: items.length > 0 && items.every((item) => item.status === 'ok'),
  };
}

function tooManyError(maxQuantity: number): ConflictError {
  if (maxQuantity === 0) {
    return new ConflictError('Sorry, this size just sold out.', 'OUT_OF_STOCK');
  }
  if (maxQuantity >= MAX_LINE_QUANTITY) {
    return new ConflictError(
      `You can add at most ${MAX_LINE_QUANTITY} of one size.`,
      'OUT_OF_STOCK',
    );
  }
  const units = maxQuantity === 1 ? 'piece is' : 'pieces are';
  return new ConflictError(`Only ${maxQuantity} ${units} available in this size.`, 'OUT_OF_STOCK');
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

async function readCart(cartId: string, db: Db): Promise<Cart> {
  const row = await findCartById(cartId, db);
  return row ? toCart(row) : EMPTY_CART;
}

/** The owner's active cart. A visitor with no cart yet gets an empty one; nothing is created. */
export async function getCart(owner: CartOwner | undefined): Promise<Cart> {
  if (!owner) return EMPTY_CART;
  const row = await findActiveCart(owner);
  return row ? toCart(row) : EMPTY_CART;
}

type CartTarget = { cartId: string; newGuestToken?: string };

/**
 * The active cart to add to, created if needed. A visitor with no cart, or a guest whose token
 * points at a checked-out or abandoned cart, gets a new guest token (the hash is unique per cart).
 */
async function findOrCreateCart(owner: CartOwner | undefined, tx: Db): Promise<CartTarget> {
  if (owner && 'userId' in owner) {
    const active = await findActiveCart(owner, tx);
    if (active) return { cartId: active.id };
    return { cartId: (await createCart(owner, tx)).id };
  }

  if (owner) {
    const existing = await findCartByGuestHash(owner.guestTokenHash, tx);
    if (existing?.status === 'ACTIVE') return { cartId: existing.id };
    // No row at all (e.g. cleaned up): the token can be reused for a fresh cart.
    if (!existing) return { cartId: (await createCart(owner, tx)).id };
  }

  const newGuestToken = createGuestToken();
  const cart = await createCart({ guestTokenHash: hashGuestToken(newGuestToken) }, tx);
  return { cartId: cart.id, newGuestToken };
}

export type AddItemResult = {
  cart: Cart;
  /** True when a new line was created, false when an existing line's quantity went up. */
  created: boolean;
  /** Set when a guest cart was created: the controller puts it in the cart cookie. */
  newGuestToken?: string;
};

async function addItemOnce(
  owner: CartOwner | undefined,
  input: AddCartItemBody,
): Promise<AddItemResult> {
  return prisma.$transaction(async (tx) => {
    const variant = await findVariantStock(input.variantId, tx);
    if (!variant || !variant.product.isActive) {
      throw new NotFoundError("We couldn't find that piece.");
    }
    const maxQuantity = maxQuantityFor(variant);
    if (maxQuantity === 0) throw tooManyError(0);

    const { cartId, newGuestToken } = await findOrCreateCart(owner, tx);
    const existing = await findCartItemQuantity(cartId, variant.id, tx);
    const quantity = await incrementCartItem(cartId, variant.id, input.quantity, tx);
    // Throwing rolls the whole transaction back, including a cart created above.
    if (quantity > maxQuantity) throw tooManyError(maxQuantity);

    return {
      cart: await readCart(cartId, tx),
      created: existing === null,
      ...(newGuestToken ? { newGuestToken } : {}),
    };
  });
}

/**
 * Adds a size to the cart, creating the cart if needed. The new line quantity may not exceed
 * min(stock, 10). A race on the one-active-cart-per-user index or the one-line-per-variant
 * index is retried once, after which the other request's row is found and reused.
 */
export async function addItem(
  owner: CartOwner | undefined,
  input: AddCartItemBody,
): Promise<AddItemResult> {
  try {
    return await addItemOnce(owner, input);
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    return addItemOnce(owner, input);
  }
}

/** Sets a line's quantity. Not the owner's line: 404. Above min(stock, 10): 409 OUT_OF_STOCK. */
export async function updateItem(
  owner: CartOwner | undefined,
  itemId: string,
  quantity: number,
): Promise<Cart> {
  if (!owner) throw new NotFoundError('That item is not in your cart.');

  return prisma.$transaction(async (tx) => {
    const item = await findOwnedCartItem(owner, itemId, tx);
    if (!item) throw new NotFoundError('That item is not in your cart.');

    const maxQuantity = maxQuantityFor(item.variant);
    if (quantity > maxQuantity) throw tooManyError(maxQuantity);

    await updateOwnedCartItemQuantity(owner, itemId, quantity, tx);
    const row = await findActiveCart(owner, tx);
    return row ? toCart(row) : EMPTY_CART;
  });
}

/** Removes a line and returns the updated cart. Not the owner's line: 404. */
export async function removeItem(owner: CartOwner | undefined, itemId: string): Promise<Cart> {
  if (!owner) throw new NotFoundError('That item is not in your cart.');

  const deleted = await deleteOwnedCartItem(owner, itemId);
  if (deleted === 0) throw new NotFoundError('That item is not in your cart.');
  return getCart(owner);
}

/**
 * Moves a guest cart into the user's active cart on login or signup, in one transaction.
 * Quantities for the same size are added and capped at min(stock, 10); sold-out and archived
 * lines are dropped. The guest cart is then marked ABANDONED (docs/database.md).
 */
export async function mergeGuestCart(userId: string, guestTokenHash: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const guestCart = await findActiveCart({ guestTokenHash }, tx);
    if (!guestCart) return;

    if (guestCart.items.length > 0) {
      const owner: CartOwner = { userId };
      const userCart = await findActiveCart(owner, tx);
      const userCartId = userCart?.id ?? (await createCart(owner, tx)).id;
      const userQuantities = new Map(
        (userCart?.items ?? []).map((item) => [item.variantId, item.quantity]),
      );

      for (const item of guestCart.items) {
        const cap = maxQuantityFor(item.variant);
        const current = userQuantities.get(item.variantId) ?? 0;
        const merged = Math.min(current + item.quantity, cap);
        if (merged > current) {
          await setCartItemQuantityByVariant(userCartId, item.variantId, merged, tx);
        }
      }
    }

    await setCartStatus(guestCart.id, 'ABANDONED', tx);
  });
}
