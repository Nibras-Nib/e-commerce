import { productListQuerySchema, productSlugParamsSchema } from '@ecommerce/shared';
import { Router } from 'express';

import { getProductHandler, listProductsHandler } from '../controllers/product-controller.js';
import { validate } from '../middleware/validate.js';

/** Mounted at /api/v1/products. Public: no auth. */
export const productRouter = Router();

productRouter.get('/', validate({ query: productListQuerySchema }), listProductsHandler);
productRouter.get('/:slug', validate({ params: productSlugParamsSchema }), getProductHandler);
