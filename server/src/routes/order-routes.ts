import {
  orderListQuerySchema,
  orderNumberParamsSchema,
  placeOrderBodySchema,
} from '@ecommerce/shared';
import { Router } from 'express';

import {
  getMyOrderHandler,
  listMyOrdersHandler,
  placeOrderHandler,
} from '../controllers/order-controller.js';
import { orderIpRateLimit, orderPhoneRateLimit } from '../middleware/rate-limit.js';
import { requireAuth } from '../middleware/require-auth.js';
import { resolveCartOwner } from '../middleware/resolve-cart-owner.js';
import { validate } from '../middleware/validate.js';

/**
 * Mounted at /api/v1/orders. Placing an order is open to any cart owner, guest or signed in;
 * order history is for signed-in customers only, each seeing just their own orders.
 */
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

orderRouter.get('/', requireAuth, validate({ query: orderListQuerySchema }), listMyOrdersHandler);
orderRouter.get(
  '/:orderNumber',
  requireAuth,
  validate({ params: orderNumberParamsSchema }),
  getMyOrderHandler,
);
