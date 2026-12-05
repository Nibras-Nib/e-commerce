import { cartItemParamsSchema } from '@ecommerce/shared';
import type { AddCartItemBody, UpdateCartItemBody } from '@ecommerce/shared';
import type { Request, Response } from 'express';

import { setCartCookie } from '../lib/cart-token.js';
import { sendSuccess } from '../lib/respond.js';
import { addItem, getCart, removeItem, updateItem } from '../services/cart-service.js';

type NoParams = Record<string, never>;

// resolveCartOwner has set req.cartOwner (or left it unset for a visitor with no cart yet), and
// validate() has parsed the body and params. Params are typed loosely by Express, so handlers
// parse them once more (it can't fail here) to get the real type without a cast.

export async function getCartHandler(req: Request, res: Response): Promise<void> {
  sendSuccess(res, 200, await getCart(req.cartOwner));
}

export async function addCartItemHandler(
  req: Request<NoParams, unknown, AddCartItemBody>,
  res: Response,
): Promise<void> {
  const { cart, created, newGuestToken } = await addItem(req.cartOwner, req.body);
  if (newGuestToken) setCartCookie(res, newGuestToken);
  sendSuccess(res, created ? 201 : 200, cart);
}

export async function updateCartItemHandler(
  req: Request<Record<string, string>, unknown, UpdateCartItemBody>,
  res: Response,
): Promise<void> {
  const { itemId } = cartItemParamsSchema.parse(req.params);
  sendSuccess(res, 200, await updateItem(req.cartOwner, itemId, req.body.quantity));
}

export async function removeCartItemHandler(req: Request, res: Response): Promise<void> {
  const { itemId } = cartItemParamsSchema.parse(req.params);
  sendSuccess(res, 200, await removeItem(req.cartOwner, itemId));
}
