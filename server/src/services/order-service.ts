import type {
  OrderDetail,
  OrderList,
  OrderListQuery,
  OrderSummary,
  PlacedOrder,
  PlaceOrderBody,
} from '@ecommerce/shared';

import { BadRequestError, ConflictError, NotFoundError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { findActiveCart, setCartStatus } from '../models/cart-model.js';
import {
  createOrderWithItems,
  decrementStockIfAvailable,
  findOrderForUser,
  listOrdersForUser,
} from '../models/order-model.js';
import type { NewOrder, OrderDetailRow, OrderSummaryRow } from '../models/order-model.js';
import type { CartOwner } from '../types/cart-owner.js';

/** No shipping rules yet: delivery is free until they exist (docs/database.md). */
const SHIPPING_CENTS = 0;

/**
 * Turns the owner's active cart into a PENDING cash-on-delivery order in one transaction
 * (docs/database.md, "Checkout transaction"): stock is reserved with conditional decrements,
 * prices are snapshotted, totals are computed here, and the cart is marked CHECKED_OUT.
 * Any failure rolls everything back.
 */
export async function placeOrder(
  owner: CartOwner | undefined,
  body: PlaceOrderBody,
): Promise<PlacedOrder> {
  if (body.paymentMethod !== 'COD') {
    throw new BadRequestError(
      'Only cash on delivery is available right now.',
      'PAYMENT_METHOD_UNAVAILABLE',
    );
  }
  if (!owner) throw new BadRequestError('Your cart is empty.', 'CART_EMPTY');

  return prisma.$transaction(async (tx) => {
    const cart = await findActiveCart(owner, tx);
    if (!cart || cart.items.length === 0) {
      throw new BadRequestError('Your cart is empty.', 'CART_EMPTY');
    }

    const lines: NewOrder['items'] = [];
    for (const item of cart.items) {
      const { variant } = item;
      const { product } = variant;
      if (!product.isActive) {
        throw new ConflictError(
          `${product.name} is no longer available. Remove it from your cart to continue.`,
          'PRODUCT_UNAVAILABLE',
        );
      }
      const reserved = await decrementStockIfAvailable(tx, item.variantId, item.quantity);
      if (!reserved) {
        throw new ConflictError(
          `Not enough stock for ${product.name} (size ${variant.size}). Update your cart and try again.`,
          'OUT_OF_STOCK',
        );
      }
      lines.push({
        variantId: item.variantId,
        productName: product.name,
        size: variant.size,
        unitPriceCents: variant.priceOverrideCents ?? product.priceCents,
        quantity: item.quantity,
      });
    }

    const subtotalCents = lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
    const order = await createOrderWithItems(tx, {
      userId: 'userId' in owner ? owner.userId : null,
      contactName: body.name,
      contactPhone: body.phone,
      contactEmail: body.email ?? null,
      shippingAddress: body.address,
      customerNote: body.note ?? null,
      subtotalCents,
      shippingCents: SHIPPING_CENTS,
      totalCents: subtotalCents + SHIPPING_CENTS,
      items: lines,
    });

    await setCartStatus(cart.id, 'CHECKED_OUT', tx);
    return order;
  });
}

export function toOrderSummary(row: OrderSummaryRow): OrderSummary {
  return {
    orderNumber: row.orderNumber,
    createdAt: row.createdAt.toISOString(),
    status: row.status,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    totalCents: row.totalCents,
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
  };
}

/**
 * Maps an order to what its owner sees. Lines keep their checkout snapshot; a link and image
 * are added only while the piece is still for sale. The support note is never selected.
 */
export function toOrderDetail(row: OrderDetailRow): OrderDetail {
  return {
    orderNumber: row.orderNumber,
    createdAt: row.createdAt.toISOString(),
    status: row.status,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    paidAt: row.paidAt?.toISOString() ?? null,
    contactName: row.contactName,
    contactPhone: row.contactPhone,
    contactEmail: row.contactEmail,
    shippingAddress: row.shippingAddress,
    customerNote: row.customerNote,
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
        imageUrl: forSale ? (product.images[0]?.url ?? null) : null,
      };
    }),
    subtotalCents: row.subtotalCents,
    shippingCents: row.shippingCents,
    totalCents: row.totalCents,
  };
}

/** The signed-in customer's orders, newest first. A page past the end is an empty list. */
export async function listMyOrders(userId: string, query: OrderListQuery): Promise<OrderList> {
  const { rows, total } = await listOrdersForUser(userId, {
    skip: (query.page - 1) * query.pageSize,
    take: query.pageSize,
  });
  return {
    items: rows.map(toOrderSummary),
    page: query.page,
    pageSize: query.pageSize,
    total,
  };
}

/** One of the customer's own orders. Missing and someone else's get the same 404. */
export async function getMyOrder(userId: string, orderNumber: number): Promise<OrderDetail> {
  const row = await findOrderForUser(userId, orderNumber);
  if (!row) throw new NotFoundError("We couldn't find that order.");
  return toOrderDetail(row);
}
