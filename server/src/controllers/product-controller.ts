import { productListQuerySchema, productSlugParamsSchema } from '@ecommerce/shared';
import type { Request, Response } from 'express';

import { sendSuccess } from '../lib/respond.js';
import { getProductBySlug, listProducts } from '../services/product-service.js';

// validate() has already rejected bad input and replaced req.query / req.params with the
// parsed values. Express types them loosely, so each handler parses once more (it can't fail
// here) to get the real type without a cast.

export async function listProductsHandler(req: Request, res: Response): Promise<void> {
  const query = productListQuerySchema.parse(req.query);
  sendSuccess(res, 200, await listProducts(query));
}

export async function getProductHandler(req: Request, res: Response): Promise<void> {
  const { slug } = productSlugParamsSchema.parse(req.params);
  sendSuccess(res, 200, await getProductBySlug(slug));
}
