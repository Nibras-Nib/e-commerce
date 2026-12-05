import type { Prisma } from '../generated/prisma/client.js';

type Tx = Prisma.TransactionClient;

/**
 * Takes `quantity` units of a variant only if that many remain, in one conditional UPDATE, so two
 * concurrent checkouts can't both take the last unit. Returns false when stock ran out.
 */
export async function decrementStockIfAvailable(
  tx: Tx,
  variantId: string,
  quantity: number,
): Promise<boolean> {
  const { count } = await tx.productVariant.updateMany({
    where: { id: variantId, stock: { gte: quantity } },
    data: { stock: { decrement: quantity } },
  });
  return count === 1;
}

export type NewOrder = {
  userId: string | null;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
  shippingAddress: string;
  customerNote: string | null;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  items: {
    variantId: string;
    productName: string;
    size: string;
    unitPriceCents: number;
    quantity: number;
  }[];
};

const placedOrderSelect = {
  orderNumber: true,
  status: true,
  paymentMethod: true,
  contactPhone: true,
  subtotalCents: true,
  shippingCents: true,
  totalCents: true,
  items: {
    orderBy: { productName: 'asc' },
    select: { productName: true, size: true, unitPriceCents: true, quantity: true },
  },
} as const satisfies Prisma.OrderSelect;

export type PlacedOrderRow = Prisma.OrderGetPayload<{ select: typeof placedOrderSelect }>;

/** Creates a PENDING cash-on-delivery order with its snapshotted lines. */
export async function createOrderWithItems(tx: Tx, order: NewOrder): Promise<PlacedOrderRow> {
  const { items, ...fields } = order;
  return tx.order.create({
    data: { ...fields, paymentMethod: 'COD', items: { create: items } },
    select: placedOrderSelect,
  });
}
