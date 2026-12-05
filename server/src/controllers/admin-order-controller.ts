import {
  adminOrderListQuerySchema,
  adminOrderUpdateBodySchema,
  orderNumberParamsSchema,
} from '@ecommerce/shared';
import type { Request, Response } from 'express';

import { sendSuccess } from '../lib/respond.js';
import { getOrder, listOrders, updateOrder } from '../services/admin-order-service.js';

// Mounted behind requireAuth + requireAdmin (routes/admin-routes.ts). validate() has already
// parsed each part; handlers parse once more (it can't fail here) to get the real types.

export async function listOrdersHandler(req: Request, res: Response): Promise<void> {
  const query = adminOrderListQuerySchema.parse(req.query);
  sendSuccess(res, 200, await listOrders(query));
}

export async function getOrderHandler(req: Request, res: Response): Promise<void> {
  const { orderNumber } = orderNumberParamsSchema.parse(req.params);
  sendSuccess(res, 200, await getOrder(orderNumber));
}

export async function updateOrderHandler(req: Request, res: Response): Promise<void> {
  const { orderNumber } = orderNumberParamsSchema.parse(req.params);
  const body = adminOrderUpdateBodySchema.parse(req.body);
  sendSuccess(res, 200, await updateOrder(orderNumber, body));
}
