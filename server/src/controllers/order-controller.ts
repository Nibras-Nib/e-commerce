import { orderListQuerySchema, orderNumberParamsSchema } from '@ecommerce/shared';
import type { PlaceOrderBody } from '@ecommerce/shared';
import type { Request, Response } from 'express';

import { clearCartCookie } from '../lib/cart-token.js';
import { UnauthorizedError } from '../lib/errors.js';
import { sendSuccess } from '../lib/respond.js';
import { getMyOrder, listMyOrders, placeOrder } from '../services/order-service.js';

type NoParams = Record<string, never>;

export async function placeOrderHandler(
  req: Request<NoParams, unknown, PlaceOrderBody>,
  res: Response,
): Promise<void> {
  const order = await placeOrder(req.cartOwner, req.body);
  // The guest's cart is now CHECKED_OUT and its token hash is unique, so the next
  // add-to-cart needs a fresh token: drop the old cookie.
  if (req.cartOwner && 'guestTokenHash' in req.cartOwner) clearCartCookie(res);
  sendSuccess(res, 201, order);
}

// The routes below run requireAuth, so req.user is set; validate() has parsed the query and
// params, and handlers parse once more (it can't fail here) to get the real types.

export async function listMyOrdersHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const query = orderListQuerySchema.parse(req.query);
  sendSuccess(res, 200, await listMyOrders(req.user.id, query));
}

export async function getMyOrderHandler(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new UnauthorizedError();
  const { orderNumber } = orderNumberParamsSchema.parse(req.params);
  sendSuccess(res, 200, await getMyOrder(req.user.id, orderNumber));
}
