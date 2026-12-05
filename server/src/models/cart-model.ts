import type { CartStatus, Prisma, PrismaClient } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';
import type { CartOwner } from '../types/cart-owner.js';

/** The shared client, or the transaction client a service passes in. */
export type Db = PrismaClient | Prisma.TransactionClient;

/** Everything the cart response needs: each line's variant stock and price, product and image. */
const cartSelect = {
  id: true,
  items: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      variantId: true,
      quantity: true,
      variant: {
        select: {
          size: true,
          stock: true,
          priceOverrideCents: true,
          product: {
            select: {
              name: true,
              slug: true,
              priceCents: true,
              isActive: true,
              images: { where: { position: 0 }, take: 1, select: { url: true, alt: true } },
            },
          },
        },
      },
    },
  },
} as const satisfies Prisma.CartSelect;

export type CartRow = Prisma.CartGetPayload<{ select: typeof cartSelect }>;

/** The owner's ACTIVE cart with its lines, or null. Ownership is part of the query. */
export async function findActiveCart(owner: CartOwner, db: Db = prisma): Promise<CartRow | null> {
  return db.cart.findFirst({ where: { ...owner, status: 'ACTIVE' }, select: cartSelect });
}

/** A cart by id, for re-reading a cart the service has just found or created for the owner. */
export async function findCartById(cartId: string, db: Db = prisma): Promise<CartRow | null> {
  return db.cart.findUnique({ where: { id: cartId }, select: cartSelect });
}

/** The cart a guest token points at, whatever its status (the hash is unique across carts). */
export async function findCartByGuestHash(
  guestTokenHash: string,
  db: Db = prisma,
): Promise<{ id: string; status: CartStatus } | null> {
  return db.cart.findUnique({ where: { guestTokenHash }, select: { id: true, status: true } });
}

export async function createCart(owner: CartOwner, db: Db = prisma): Promise<{ id: string }> {
  return db.cart.create({ data: owner, select: { id: true } });
}

export async function setCartStatus(
  cartId: string,
  status: CartStatus,
  db: Db = prisma,
): Promise<void> {
  await db.cart.update({ where: { id: cartId }, data: { status }, select: { id: true } });
}

export type VariantStockRow = { id: string; stock: number; product: { isActive: boolean } };

/** A variant with its stock and whether its product is still for sale, or null. */
export async function findVariantStock(
  variantId: string,
  db: Db = prisma,
): Promise<VariantStockRow | null> {
  return db.productVariant.findUnique({
    where: { id: variantId },
    select: { id: true, stock: true, product: { select: { isActive: true } } },
  });
}

export async function findCartItemQuantity(
  cartId: string,
  variantId: string,
  db: Db = prisma,
): Promise<number | null> {
  const item = await db.cartItem.findUnique({
    where: { cartId_variantId: { cartId, variantId } },
    select: { quantity: true },
  });
  return item?.quantity ?? null;
}

/** Adds `quantity` to the variant's line, creating the line if needed. Returns the new quantity. */
export async function incrementCartItem(
  cartId: string,
  variantId: string,
  quantity: number,
  db: Db = prisma,
): Promise<number> {
  const item = await db.cartItem.upsert({
    where: { cartId_variantId: { cartId, variantId } },
    create: { cartId, variantId, quantity },
    update: { quantity: { increment: quantity } },
    select: { quantity: true },
  });
  return item.quantity;
}

/** Sets the variant's line to exactly `quantity`, creating it if needed. */
export async function setCartItemQuantityByVariant(
  cartId: string,
  variantId: string,
  quantity: number,
  db: Db = prisma,
): Promise<void> {
  await db.cartItem.upsert({
    where: { cartId_variantId: { cartId, variantId } },
    create: { cartId, variantId, quantity },
    update: { quantity },
    select: { id: true },
  });
}

/** One line of the owner's active cart with its variant's stock, or null if it isn't theirs. */
export async function findOwnedCartItem(
  owner: CartOwner,
  itemId: string,
  db: Db = prisma,
): Promise<{ id: string; variant: VariantStockRow } | null> {
  return db.cartItem.findFirst({
    where: { id: itemId, cart: { ...owner, status: 'ACTIVE' } },
    select: {
      id: true,
      variant: { select: { id: true, stock: true, product: { select: { isActive: true } } } },
    },
  });
}

/** Sets a line's quantity, scoped to the owner's active cart. Returns how many rows changed. */
export async function updateOwnedCartItemQuantity(
  owner: CartOwner,
  itemId: string,
  quantity: number,
  db: Db = prisma,
): Promise<number> {
  const { count } = await db.cartItem.updateMany({
    where: { id: itemId, cart: { ...owner, status: 'ACTIVE' } },
    data: { quantity },
  });
  return count;
}

/** Removes a line, scoped to the owner's active cart. Returns how many rows were deleted. */
export async function deleteOwnedCartItem(
  owner: CartOwner,
  itemId: string,
  db: Db = prisma,
): Promise<number> {
  const { count } = await db.cartItem.deleteMany({
    where: { id: itemId, cart: { ...owner, status: 'ACTIVE' } },
  });
  return count;
}
