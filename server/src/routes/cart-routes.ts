import {
  addCartItemBodySchema,
  cartItemParamsSchema,
  updateCartItemBodySchema,
} from '@ecommerce/shared';
import { Router } from 'express';

import {
  addCartItemHandler,
  getCartHandler,
  removeCartItemHandler,
  updateCartItemHandler,
} from '../controllers/cart-controller.js';
import { cartWriteRateLimit } from '../middleware/rate-limit.js';
import { resolveCartOwner } from '../middleware/resolve-cart-owner.js';
import { validate } from '../middleware/validate.js';

/** Mounted at /api/v1/cart. Cart owner: a guest (cart cookie) or a signed-in user. */
export const cartRouter = Router();

cartRouter.use(resolveCartOwner);

cartRouter.get('/', getCartHandler);
cartRouter.post(
  '/items',
  cartWriteRateLimit,
  validate({ body: addCartItemBodySchema }),
  addCartItemHandler,
);
cartRouter.patch(
  '/items/:itemId',
  validate({ params: cartItemParamsSchema, body: updateCartItemBodySchema }),
  updateCartItemHandler,
);
cartRouter.delete(
  '/items/:itemId',
  validate({ params: cartItemParamsSchema }),
  removeCartItemHandler,
);
