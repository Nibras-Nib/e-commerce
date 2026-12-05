import type { AdminOrderSort, OrderStatus, PaymentMethod, PaymentStatus } from '@ecommerce/shared';

import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';

// Admin-only queries (docs/admin.md): no ownership scoping, admins see every order, guests' too.
// Never import this file from a customer route.

type Tx = Prisma.TransactionClient;

export type AdminOrderFilters = {
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  q?: string;
};

/** Largest value an `int4` order number can hold; longer digit strings can't be one. */
const MAX_ORDER_NUMBER = 2_147_483_647;

/** `q` matches the order number exactly (with or without `#`), or part of the phone or name. */
function searchWhere(q: string): Prisma.OrderWhereInput {
  const digits = q.replace(/^#/, '');
  const conditions: Prisma.OrderWhereInput[] = [
    { contactName: { contains: q, mode: 'insensitive' } },
    { contactPhone: { contains: q.replace(/[\s()-]/g, '') } },
  ];
  if (/^\d{1,10}$/.test(digits) && Number(digits) <= MAX_ORDER_NUMBER) {
    conditions.unshift({ orderNumber: Number(digits) });
  }
  return { OR: conditions };
}

function toWhere(filters: AdminOrderFilters): Prisma.OrderWhereInput {
  return {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.paymentStatus ? { paymentStatus: filters.paymentStatus } : {}),
    ...(filters.paymentMethod ? { paymentMethod: filters.paymentMethod } : {}),
    ...(filters.q ? searchWhere(filters.q) : {}),
  };
}

const adminOrderSummarySelect = {
  orderNumber: true,
  createdAt: true,
  userId: true,
  contactName: true,
  contactPhone: true,
  totalCents: true,
  paymentMethod: true,
  paymentStatus: true,
  status: true,
  items: { select: { quantity: true } },
} as const satisfies Prisma.OrderSelect;

export type AdminOrderSummaryRow = Prisma.OrderGetPayload<{
  select: typeof adminOrderSummarySelect;
}>;

/** A page of all orders matching the filters, with the total for pagination. */
export async function listAllOrders(
  filters: AdminOrderFilters,
  sort: AdminOrderSort,
  page: { skip: number; take: number },
): Promise<{ rows: AdminOrderSummaryRow[]; total: number }> {
  const where = toWhere(filters);
  const direction = sort === 'oldest' ? 'asc' : 'desc';
  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({
      where,
      // id breaks ties so two orders placed in the same instant never swap between pages.
      orderBy: [{ createdAt: direction }, { id: direction }],
      skip: page.skip,
      take: page.take,
      select: adminOrderSummarySelect,
    }),
    prisma.order.count({ where }),
  ]);
  return { rows, total };
}

/** Everything the admin order page shows, support note included. */
const adminOrderDetailSelect = {
  id: true,
  orderNumber: true,
  createdAt: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  paidAt: true,
  userId: true,
  user: { select: { email: true } },
  contactName: true,
  contactPhone: true,
  contactEmail: true,
  shippingAddress: true,
  customerNote: true,
  supportNote: true,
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
              media: { where: { position: 0 }, take: 1, select: { url: true } },
            },
          },
        },
      },
    },
  },
} as const satisfies Prisma.OrderSelect;

export type AdminOrderDetailRow = Prisma.OrderGetPayload<{
  select: typeof adminOrderDetailSelect;
}>;

export async function findOrderByNumber(
  orderNumber: number,
  db: Tx | typeof prisma = prisma,
): Promise<AdminOrderDetailRow | null> {
  return db.order.findUnique({ where: { orderNumber }, select: adminOrderDetailSelect });
}

const orderStateSelect = {
  id: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  items: { select: { variantId: true, quantity: true } },
} as const satisfies Prisma.OrderSelect;

export type OrderStateRow = Prisma.OrderGetPayload<{ select: typeof orderStateSelect }>;

/** The fields an update decides on, read inside the update's transaction. */
export async function findOrderState(tx: Tx, orderNumber: number): Promise<OrderStateRow | null> {
  return tx.order.findUnique({ where: { orderNumber }, select: orderStateSelect });
}

/**
 * Moves an order to `to` only if it's still `from`, so two admins acting at once can't both apply
 * a change. Returns false when someone else changed it first.
 */
export async function setStatusIfUnchanged(
  tx: Tx,
  orderId: string,
  from: OrderStatus,
  to: OrderStatus,
): Promise<boolean> {
  const { count } = await tx.order.updateMany({
    where: { id: orderId, status: from },
    data: { status: to },
  });
  return count === 1;
}

/** Records cash collected on a delivered, unpaid COD order. False if it no longer qualifies. */
export async function markCodPaidIfPending(tx: Tx, orderId: string): Promise<boolean> {
  const { count } = await tx.order.updateMany({
    where: { id: orderId, paymentMethod: 'COD', status: 'DELIVERED', paymentStatus: 'PENDING' },
    data: { paymentStatus: 'PAID', paidAt: new Date() },
  });
  return count === 1;
}

export async function setSupportNote(tx: Tx, orderId: string, note: string | null): Promise<void> {
  await tx.order.update({
    where: { id: orderId },
    data: { supportNote: note },
    select: { id: true },
  });
}

/**
 * Gives a cancelled order's units back to stock. Items whose size was deleted since have no
 * variant (`SetNull`) and are skipped.
 */
export async function restoreStock(tx: Tx, items: OrderStateRow['items']): Promise<void> {
  for (const item of items) {
    if (!item.variantId) continue;
    await tx.productVariant.updateMany({
      where: { id: item.variantId },
      data: { stock: { increment: item.quantity } },
    });
  }
}
