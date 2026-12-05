import { placeOrderBodySchema } from '@ecommerce/shared';
import { Router } from 'express';

import { placeOrderHandler } from '../controllers/order-controller.js';
import { orderIpRateLimit, orderPhoneRateLimit } from '../middleware/rate-limit.js';
import { resolveCartOwner } from '../middleware/resolve-cart-owner.js';
import { validate } from '../middleware/validate.js';

/** Mounted at /api/v1/orders. Placing an order is open to any cart owner, guest or signed in. */
export const orderRouter = Router();

// The phone limit runs after validate() so it keys on the normalized number.
orderRouter.post(
  '/',
  resolveCartOwner,
  orderIpRateLimit,
  validate({ body: placeOrderBodySchema }),
  orderPhoneRateLimit,
  placeOrderHandler,
);
