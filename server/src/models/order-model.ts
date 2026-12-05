import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';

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

const orderSummarySelect = {
  orderNumber: true,
  createdAt: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  totalCents: true,
  items: { select: { quantity: true } },
} as const satisfies Prisma.OrderSelect;

export type OrderSummaryRow = Prisma.OrderGetPayload<{ select: typeof orderSummarySelect }>;

/** A page of the user's own orders, newest first, with the total for pagination. */
export async function listOrdersForUser(
  userId: string,
  page: { skip: number; take: number },
): Promise<{ rows: OrderSummaryRow[]; total: number }> {
  const where: Prisma.OrderWhereInput = { userId };
  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      // id breaks ties so two orders placed in the same instant never swap between pages.
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: page.skip,
      take: page.take,
      select: orderSummarySelect,
    }),
    prisma.order.count({ where }),
  ]);
  return { rows, total };
}

/** Everything the order page shows. Deliberately not `supportNote`: that stays with support. */
const orderDetailSelect = {
  orderNumber: true,
  createdAt: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  paidAt: true,
  contactName: true,
  contactPhone: true,
  contactEmail: true,
  shippingAddress: true,
  customerNote: true,
  subtotalCents: true,
  shippingCents: true,
  totalCents: true,
  items: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      productName: true,
      size: true,
      unitPriceCents: true,
      quantity: true,
      variant: {
        select: {
          product: {
            select: {
              slug: true,
              isActive: true,
              images: { where: { position: 0 }, take: 1, select: { url: true } },
            },
          },
        },
      },
    },
  },
} as const satisfies Prisma.OrderSelect;

export type OrderDetailRow = Prisma.OrderGetPayload<{ select: typeof orderDetailSelect }>;

/** One of the user's own orders by number, or null if it's missing or someone else's. */
export async function findOrderForUser(
  userId: string,
  orderNumber: number,
): Promise<OrderDetailRow | null> {
  return prisma.order.findFirst({ where: { orderNumber, userId }, select: orderDetailSelect });
}
