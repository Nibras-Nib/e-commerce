import type { PlaceOrderBody } from '@ecommerce/shared';
import type { Request, Response } from 'express';

import { clearCartCookie } from '../lib/cart-token.js';
import { sendSuccess } from '../lib/respond.js';
import { placeOrder } from '../services/order-service.js';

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
