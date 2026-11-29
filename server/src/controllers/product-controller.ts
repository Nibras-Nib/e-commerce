import { productListQuerySchema } from '@ecommerce/shared';
import type { Request, Response } from 'express';

import { sendSuccess } from '../lib/respond.js';
import { listProducts } from '../services/product-service.js';

export async function listProductsHandler(req: Request, res: Response): Promise<void> {
  // validate() has already rejected bad input and replaced req.query with the parsed value.
  // Express types query as ParsedQs, so parse once more (it can't fail here) to get the type
  // without a cast.
  const query = productListQuerySchema.parse(req.query);
  sendSuccess(res, 200, await listProducts(query));
}
