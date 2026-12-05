import {
  adminMediaParamsSchema,
  adminOrderListQuerySchema,
  adminOrderUpdateBodySchema,
  adminProductCreateBodySchema,
  adminProductListQuerySchema,
  adminProductParamsSchema,
  adminProductUpdateBodySchema,
  adminVariantCreateBodySchema,
  adminVariantParamsSchema,
  adminVariantUpdateBodySchema,
  mediaAltBodySchema,
  mediaOrderBodySchema,
  orderNumberParamsSchema,
} from '@ecommerce/shared';
import { Router } from 'express';

import {
  getOrderHandler,
  listOrdersHandler,
  updateOrderHandler,
} from '../controllers/admin-order-controller.js';
import {
  addVariantHandler,
  archiveProductHandler,
  createProductHandler,
  deleteMediaHandler,
  getProductHandler,
  listCategoriesHandler,
  listProductsHandler,
  removeVariantHandler,
  reorderMediaHandler,
  updateMediaHandler,
  updateProductHandler,
  updateVariantHandler,
  uploadMediaHandler,
} from '../controllers/admin-product-controller.js';
import { adminUploadRateLimit } from '../middleware/rate-limit.js';
import { requireAdmin, requireAuth } from '../middleware/require-auth.js';
import { uploadImage } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';

/**
 * Mounted at /api/v1/admin. Every admin endpoint lives in this router, and the router itself runs
 * requireAuth + requireAdmin before anything else: 401 without a valid session, 403 for a
 * non-admin, before any controller or query runs (docs/admin.md, docs/auth.md).
 */
export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

// ─── Orders ──────────────────────────────────────────────────────────────────

adminRouter.get('/orders', validate({ query: adminOrderListQuerySchema }), listOrdersHandler);
adminRouter.get(
  '/orders/:orderNumber',
  validate({ params: orderNumberParamsSchema }),
  getOrderHandler,
);
adminRouter.patch(
  '/orders/:orderNumber',
  validate({ params: orderNumberParamsSchema, body: adminOrderUpdateBodySchema }),
  updateOrderHandler,
);

// ─── Categories (options for the product form) ───────────────────────────────

adminRouter.get('/categories', listCategoriesHandler);

// ─── Products ────────────────────────────────────────────────────────────────

adminRouter.get('/products', validate({ query: adminProductListQuerySchema }), listProductsHandler);
adminRouter.post(
  '/products',
  validate({ body: adminProductCreateBodySchema }),
  createProductHandler,
);
adminRouter.get('/products/:id', validate({ params: adminProductParamsSchema }), getProductHandler);
adminRouter.patch(
  '/products/:id',
  validate({ params: adminProductParamsSchema, body: adminProductUpdateBodySchema }),
  updateProductHandler,
);
// "Delete" archives: the row stays so past orders keep their links.
adminRouter.delete(
  '/products/:id',
  validate({ params: adminProductParamsSchema }),
  archiveProductHandler,
);

// ─── Sizes ───────────────────────────────────────────────────────────────────

adminRouter.post(
  '/products/:id/variants',
  validate({ params: adminProductParamsSchema, body: adminVariantCreateBodySchema }),
  addVariantHandler,
);
adminRouter.patch(
  '/products/:id/variants/:variantId',
  validate({ params: adminVariantParamsSchema, body: adminVariantUpdateBodySchema }),
  updateVariantHandler,
);
adminRouter.delete(
  '/products/:id/variants/:variantId',
  validate({ params: adminVariantParamsSchema }),
  removeVariantHandler,
);

// ─── Photos ──────────────────────────────────────────────────────────────────

// Multipart (the one exception to JSON-only, see middleware/require-json.ts). multer parses the
// file into memory first, so validate() then sees the `alt` text field in req.body.
adminRouter.post(
  '/products/:id/media',
  adminUploadRateLimit,
  uploadImage,
  validate({ params: adminProductParamsSchema, body: mediaAltBodySchema }),
  uploadMediaHandler,
);
adminRouter.put(
  '/products/:id/media/order',
  validate({ params: adminProductParamsSchema, body: mediaOrderBodySchema }),
  reorderMediaHandler,
);
adminRouter.patch(
  '/products/:id/media/:mediaId',
  validate({ params: adminMediaParamsSchema, body: mediaAltBodySchema }),
  updateMediaHandler,
);
adminRouter.delete(
  '/products/:id/media/:mediaId',
  validate({ params: adminMediaParamsSchema }),
  deleteMediaHandler,
);
