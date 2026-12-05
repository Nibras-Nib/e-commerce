import {
  adminMediaParamsSchema,
  adminProductCreateBodySchema,
  adminProductListQuerySchema,
  adminProductParamsSchema,
  adminProductUpdateBodySchema,
  adminVariantCreateBodySchema,
  adminVariantParamsSchema,
  adminVariantUpdateBodySchema,
  mediaAltBodySchema,
  mediaOrderBodySchema,
} from '@ecommerce/shared';
import type { Request, Response } from 'express';

import { ValidationError } from '../lib/errors.js';
import { sendSuccess } from '../lib/respond.js';
import {
  addVariant,
  archiveProduct,
  createProduct,
  deleteMedia,
  getCategoryOptions,
  getProduct,
  listProducts,
  removeVariant,
  reorderMedia,
  updateMediaAltText,
  updateProduct,
  updateVariant,
  uploadMedia,
} from '../services/admin-product-service.js';

// Mounted behind requireAuth + requireAdmin (routes/admin-routes.ts). validate() has already
// parsed each part; handlers parse once more (it can't fail here) to get the real types.

export async function listCategoriesHandler(_req: Request, res: Response): Promise<void> {
  sendSuccess(res, 200, await getCategoryOptions());
}

export async function listProductsHandler(req: Request, res: Response): Promise<void> {
  const query = adminProductListQuerySchema.parse(req.query);
  sendSuccess(res, 200, await listProducts(query));
}

export async function getProductHandler(req: Request, res: Response): Promise<void> {
  const { id } = adminProductParamsSchema.parse(req.params);
  sendSuccess(res, 200, await getProduct(id));
}

export async function createProductHandler(req: Request, res: Response): Promise<void> {
  const body = adminProductCreateBodySchema.parse(req.body);
  sendSuccess(res, 201, await createProduct(body));
}

export async function updateProductHandler(req: Request, res: Response): Promise<void> {
  const { id } = adminProductParamsSchema.parse(req.params);
  const body = adminProductUpdateBodySchema.parse(req.body);
  sendSuccess(res, 200, await updateProduct(id, body));
}

export async function archiveProductHandler(req: Request, res: Response): Promise<void> {
  const { id } = adminProductParamsSchema.parse(req.params);
  sendSuccess(res, 200, await archiveProduct(id));
}

export async function addVariantHandler(req: Request, res: Response): Promise<void> {
  const { id } = adminProductParamsSchema.parse(req.params);
  const body = adminVariantCreateBodySchema.parse(req.body);
  sendSuccess(res, 201, await addVariant(id, body));
}

export async function updateVariantHandler(req: Request, res: Response): Promise<void> {
  const { id, variantId } = adminVariantParamsSchema.parse(req.params);
  const body = adminVariantUpdateBodySchema.parse(req.body);
  sendSuccess(res, 200, await updateVariant(id, variantId, body));
}

export async function removeVariantHandler(req: Request, res: Response): Promise<void> {
  const { id, variantId } = adminVariantParamsSchema.parse(req.params);
  sendSuccess(res, 200, await removeVariant(id, variantId));
}

/** Runs after uploadImage (multer), which guarantees req.file holds the photo in memory. */
export async function uploadMediaHandler(req: Request, res: Response): Promise<void> {
  const { id } = adminProductParamsSchema.parse(req.params);
  const { alt } = mediaAltBodySchema.parse(req.body);
  if (!req.file) throw new ValidationError([{ path: 'file', message: 'Choose a photo to upload' }]);
  sendSuccess(res, 201, await uploadMedia(id, req.file.buffer, alt));
}

export async function updateMediaHandler(req: Request, res: Response): Promise<void> {
  const { id, mediaId } = adminMediaParamsSchema.parse(req.params);
  const { alt } = mediaAltBodySchema.parse(req.body);
  sendSuccess(res, 200, await updateMediaAltText(id, mediaId, alt));
}

export async function reorderMediaHandler(req: Request, res: Response): Promise<void> {
  const { id } = adminProductParamsSchema.parse(req.params);
  const { mediaIds } = mediaOrderBodySchema.parse(req.body);
  sendSuccess(res, 200, await reorderMedia(id, mediaIds));
}

export async function deleteMediaHandler(req: Request, res: Response): Promise<void> {
  const { id, mediaId } = adminMediaParamsSchema.parse(req.params);
  sendSuccess(res, 200, await deleteMedia(id, mediaId));
}
