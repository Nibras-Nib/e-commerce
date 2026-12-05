import type {
  AdminOrderDetail,
  AdminOrderList,
  AdminOrderListQuery,
  AdminOrderSummary,
  AdminOrderUpdateBody,
} from '@ecommerce/shared';

import { ConflictError, NotFoundError } from '../lib/errors.js';
import { allowedNextStatuses, canMarkPaid, canTransition } from '../lib/order-status.js';
import { prisma } from '../lib/prisma.js';
import {
  findOrderByNumber,
  findOrderState,
  listAllOrders,
  markCodPaidIfPending,
  restoreStock,
  setStatusIfUnchanged,
  setSupportNote,
} from '../models/admin-order-model.js';
import type { AdminOrderDetailRow, AdminOrderSummaryRow } from '../models/admin-order-model.js';

const ORDER_NOT_FOUND = "We couldn't find that order.";
const ORDER_CHANGED = 'This order was just changed by someone else. Reload it and try again.';

export function toAdminOrderSummary(row: AdminOrderSummaryRow): AdminOrderSummary {
  return {
    orderNumber: row.orderNumber,
    createdAt: row.createdAt.toISOString(),
    contactName: row.contactName,
    contactPhone: row.contactPhone,
    isGuest: row.userId === null,
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
    totalCents: row.totalCents,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    status: row.status,
  };
}

/** Maps an order for the admin page, with the actions the rules allow right now. */
export function toAdminOrderDetail(row: AdminOrderDetailRow): AdminOrderDetail {
  return {
    orderNumber: row.orderNumber,
    createdAt: row.createdAt.toISOString(),
    status: row.status,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    paidAt: row.paidAt?.toISOString() ?? null,
    isGuest: row.userId === null,
    accountEmail: row.user?.email ?? null,
    contactName: row.contactName,
    contactPhone: row.contactPhone,
    contactEmail: row.contactEmail,
    shippingAddress: row.shippingAddress,
    customerNote: row.customerNote,
    supportNote: row.supportNote,
    items: row.items.map((item) => {
      const product = item.variant?.product;
      const forSale = product?.isActive === true;
      return {
        productName: item.productName,
        size: item.size,
        unitPriceCents: item.unitPriceCents,
        quantity: item.quantity,
        lineTotalCents: item.unitPriceCents * item.quantity,
        productSlug: forSale ? product.slug : null,
        imageUrl: product?.media[0]?.url ?? null,
      };
    }),
    subtotalCents: row.subtotalCents,
    shippingCents: row.shippingCents,
    totalCents: row.totalCents,
    allowedStatuses: allowedNextStatuses(row.status),
    canMarkPaid: canMarkPaid(row),
  };
}

/** Every order matching the filters. A page past the end is an empty list. */
export async function listOrders(query: AdminOrderListQuery): Promise<AdminOrderList> {
  const { rows, total } = await listAllOrders(
    {
      status: query.status,
      paymentStatus: query.paymentStatus,
      paymentMethod: query.paymentMethod,
      q: query.q,
    },
    query.sort,
    { skip: (query.page - 1) * query.pageSize, take: query.pageSize },
  );
  return {
    items: rows.map(toAdminOrderSummary),
    page: query.page,
    pageSize: query.pageSize,
    total,
  };
}

export async function getOrder(orderNumber: number): Promise<AdminOrderDetail> {
  const row = await findOrderByNumber(orderNumber);
  if (!row) throw new NotFoundError(ORDER_NOT_FOUND);
  return toAdminOrderDetail(row);
}

/**
 * Applies a status change, marks a COD payment received and/or saves the support note, all in
 * one transaction. The status goes first, so "Delivered" and "Paid" can be sent together.
 * Cancelling returns the order's units to stock. Conditional updates make a concurrent change by
 * another admin fail with 409 instead of being overwritten.
 */
export async function updateOrder(
  orderNumber: number,
  body: AdminOrderUpdateBody,
): Promise<AdminOrderDetail> {
  const row = await prisma.$transaction(async (tx) => {
    const order = await findOrderState(tx, orderNumber);
    if (!order) throw new NotFoundError(ORDER_NOT_FOUND);

    let status = order.status;
    if (body.status !== undefined && body.status !== order.status) {
      if (!canTransition(order.status, body.status)) {
        throw new ConflictError(
          `An order that is ${order.status.toLowerCase()} can't be moved to ${body.status.toLowerCase()}.`,
          'INVALID_STATUS_CHANGE',
        );
      }
      const changed = await setStatusIfUnchanged(tx, order.id, order.status, body.status);
      if (!changed) throw new ConflictError(ORDER_CHANGED);
      if (body.status === 'CANCELLED') await restoreStock(tx, order.items);
      status = body.status;
    }

    if (body.paymentStatus === 'PAID') {
      if (!canMarkPaid({ ...order, status })) {
        throw new ConflictError(
          order.paymentMethod === 'COD'
            ? 'Cash can only be marked received once the order is delivered and not yet paid.'
            : 'Online payments are confirmed by the payment provider, not by hand.',
          'INVALID_STATUS_CHANGE',
        );
      }
      const paid = await markCodPaidIfPending(tx, order.id);
      if (!paid) throw new ConflictError(ORDER_CHANGED);
    }

    if (body.supportNote !== undefined) await setSupportNote(tx, order.id, body.supportNote);

    return findOrderByNumber(orderNumber, tx);
  });

  if (!row) throw new NotFoundError(ORDER_NOT_FOUND);
  return toAdminOrderDetail(row);
}
