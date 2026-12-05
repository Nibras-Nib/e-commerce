import type {
  AdminCategoryOption,
  AdminProductCreateBody,
  AdminProductDetail,
  AdminProductList,
  AdminProductListQuery,
  AdminProductSummary,
  AdminProductUpdateBody,
  AdminVariantCreateBody,
  AdminVariantUpdateBody,
  FieldIssue,
} from '@ecommerce/shared';

import { Prisma } from '../generated/prisma/client.js';
import { destroyProductImage, uploadProductImage } from '../lib/cloudinary.js';
import type { UploadedImage } from '../lib/cloudinary.js';
import {
  BadRequestError,
  ConflictError,
  FieldConflictError,
  NotFoundError,
  ValidationError,
} from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import {
  categoryExists,
  countVariants,
  createProductWithVariants,
  createVariant,
  deleteMediaRow,
  deleteVariant,
  findMedia,
  findProductDetail,
  insertMediaAtEnd,
  listAllProducts,
  listCategories,
  listMediaIds,
  productExists,
  setMediaOrder,
  setStockIfUnchanged,
  sizeTaken,
  slugTaken,
  takenSkus,
  updateMediaAlt,
  updateProductFields,
  updateVariantFields,
  variantBelongsTo,
} from '../models/admin-product-model.js';
import type {
  AdminProductDetailRow,
  AdminProductSummaryRow,
  VariantChanges,
} from '../models/admin-product-model.js';

const PRODUCT_NOT_FOUND = "We couldn't find that product.";
const VARIANT_NOT_FOUND = "We couldn't find that size.";
const MEDIA_NOT_FOUND = "We couldn't find that photo.";

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

/**
 * Field checks run first and give a precise message; this catches the race where another admin
 * claims the same slug or SKU between the check and the write.
 */
async function withUniqueGuard<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    throw new ConflictError(
      'That slug, SKU or size was just taken. Reload and try again.',
      'CONFLICT',
      { cause: error },
    );
  }
}

function slugTakenError(): FieldConflictError {
  return new FieldConflictError('That slug is already used by another product.', 'SLUG_TAKEN', [
    { path: 'slug', message: 'Another product already uses this slug' },
  ]);
}

async function assertCategory(categoryId: string): Promise<void> {
  if (!(await categoryExists(categoryId))) {
    throw new ValidationError([{ path: 'categoryId', message: 'Choose a category' }]);
  }
}

// ─── Mapping ─────────────────────────────────────────────────────────────────

export function toAdminProductSummary(row: AdminProductSummaryRow): AdminProductSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    priceCents: row.priceCents,
    isActive: row.isActive,
    imageUrl: row.media[0]?.url ?? null,
    sizeCount: row.variants.length,
    totalStock: row.variants.reduce((sum, variant) => sum + variant.stock, 0),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toAdminProductDetail(row: AdminProductDetailRow): AdminProductDetail {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    priceCents: row.priceCents,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    variants: row.variants,
    media: row.media.map(({ publicId, ...media }) => ({
      ...media,
      inCloudinary: publicId !== null,
    })),
  };
}

async function readProduct(productId: string): Promise<AdminProductDetail> {
  const row = await findProductDetail(productId);
  if (!row) throw new NotFoundError(PRODUCT_NOT_FOUND);
  return toAdminProductDetail(row);
}

// ─── Categories and products ─────────────────────────────────────────────────

export async function getCategoryOptions(): Promise<AdminCategoryOption[]> {
  return listCategories();
}

export async function listProducts(query: AdminProductListQuery): Promise<AdminProductList> {
  const { rows, total } = await listAllProducts(
    { q: query.q, categoryId: query.categoryId, state: query.state },
    { skip: (query.page - 1) * query.pageSize, take: query.pageSize },
  );
  return {
    items: rows.map(toAdminProductSummary),
    page: query.page,
    pageSize: query.pageSize,
    total,
  };
}

export async function getProduct(productId: string): Promise<AdminProductDetail> {
  return readProduct(productId);
}

/** Creates a product and its sizes in one transaction. Slug and SKUs must be unused. */
export async function createProduct(body: AdminProductCreateBody): Promise<AdminProductDetail> {
  await assertCategory(body.categoryId);

  const issues: FieldIssue[] = [];
  if (await slugTaken(body.slug))
    issues.push({ path: 'slug', message: 'Another product already uses this slug' });
  const taken = await takenSkus(body.variants.map((variant) => variant.sku));
  body.variants.forEach((variant, index) => {
    if (taken.has(variant.sku)) {
      issues.push({ path: `variants.${index}.sku`, message: 'This SKU is already in use' });
    }
  });
  if (issues.length > 0) {
    const code = issues.some((issue) => issue.path === 'slug') ? 'SLUG_TAKEN' : 'SKU_TAKEN';
    throw new FieldConflictError('Some details are already used by another product.', code, issues);
  }

  const productId = await withUniqueGuard(() =>
    prisma.$transaction((tx) =>
      createProductWithVariants(tx, {
        name: body.name,
        slug: body.slug,
        description: body.description,
        categoryId: body.categoryId,
        priceCents: body.priceCents,
        isActive: body.isActive,
        variants: body.variants.map((variant) => ({
          size: variant.size,
          sku: variant.sku,
          stock: variant.stock,
          priceOverrideCents: variant.priceOverrideCents ?? null,
        })),
      }),
    ),
  );
  return readProduct(productId);
}

/** Updates a product's fields, including archiving (`isActive: false`) and unarchiving. */
export async function updateProduct(
  productId: string,
  body: AdminProductUpdateBody,
): Promise<AdminProductDetail> {
  if (!(await productExists(productId))) throw new NotFoundError(PRODUCT_NOT_FOUND);
  if (body.categoryId !== undefined) await assertCategory(body.categoryId);
  if (body.slug !== undefined && (await slugTaken(body.slug, productId))) throw slugTakenError();

  await withUniqueGuard(() => updateProductFields(productId, body));
  return readProduct(productId);
}

/**
 * "Deleting" a product archives it: it leaves the storefront but the row stays, so past orders
 * and their links are unaffected (docs/admin.md).
 */
export async function archiveProduct(productId: string): Promise<AdminProductDetail> {
  const updated = await updateProductFields(productId, { isActive: false });
  if (!updated) throw new NotFoundError(PRODUCT_NOT_FOUND);
  return readProduct(productId);
}

// ─── Variants ────────────────────────────────────────────────────────────────

function sizeTakenError(): FieldConflictError {
  return new FieldConflictError('This product already has that size.', 'SIZE_TAKEN', [
    { path: 'size', message: 'This product already has this size' },
  ]);
}

function skuTakenError(): FieldConflictError {
  return new FieldConflictError('That SKU is already in use.', 'SKU_TAKEN', [
    { path: 'sku', message: 'This SKU is already in use' },
  ]);
}

export async function addVariant(
  productId: string,
  body: AdminVariantCreateBody,
): Promise<AdminProductDetail> {
  if (!(await productExists(productId))) throw new NotFoundError(PRODUCT_NOT_FOUND);
  if (await sizeTaken(productId, body.size)) throw sizeTakenError();
  if ((await takenSkus([body.sku])).size > 0) throw skuTakenError();

  await withUniqueGuard(() =>
    createVariant(productId, {
      size: body.size,
      sku: body.sku,
      stock: body.stock,
      priceOverrideCents: body.priceOverrideCents ?? null,
    }),
  );
  return readProduct(productId);
}

/**
 * Updates a size's details and/or its stock. Stock only changes if it's still `expectedStock`;
 * otherwise 409 STOCK_CHANGED and the admin sees the current value.
 */
export async function updateVariant(
  productId: string,
  variantId: string,
  body: AdminVariantUpdateBody,
): Promise<AdminProductDetail> {
  if (!(await variantBelongsTo(productId, variantId))) throw new NotFoundError(VARIANT_NOT_FOUND);
  if (body.size !== undefined && (await sizeTaken(productId, body.size, variantId))) {
    throw sizeTakenError();
  }
  if (body.sku !== undefined && (await takenSkus([body.sku], variantId)).size > 0) {
    throw skuTakenError();
  }

  const changes: VariantChanges = {
    ...(body.size !== undefined ? { size: body.size } : {}),
    ...(body.sku !== undefined ? { sku: body.sku } : {}),
    ...(body.priceOverrideCents !== undefined
      ? { priceOverrideCents: body.priceOverrideCents }
      : {}),
  };

  await withUniqueGuard(() =>
    prisma.$transaction(async (tx) => {
      if (Object.keys(changes).length > 0) {
        await updateVariantFields(productId, variantId, changes, tx);
      }
      if (body.stock !== undefined && body.expectedStock !== undefined) {
        const set = await setStockIfUnchanged(
          productId,
          variantId,
          body.expectedStock,
          body.stock,
          tx,
        );
        if (!set) {
          throw new ConflictError(
            'The stock changed while you were editing (probably a sale). Check the new number and try again.',
            'STOCK_CHANGED',
          );
        }
      }
    }),
  );
  return readProduct(productId);
}

/** Removes a size. A product keeps at least one, so it can still be sold. */
export async function removeVariant(
  productId: string,
  variantId: string,
): Promise<AdminProductDetail> {
  if (!(await variantBelongsTo(productId, variantId))) throw new NotFoundError(VARIANT_NOT_FOUND);
  if ((await countVariants(productId)) <= 1) {
    throw new BadRequestError(
      'A product needs at least one size. Add another before removing this one.',
    );
  }
  await deleteVariant(productId, variantId);
  return readProduct(productId);
}

// ─── Media ───────────────────────────────────────────────────────────────────

async function saveUploadedImage(
  productId: string,
  image: UploadedImage,
  alt: string,
): Promise<void> {
  const media = {
    productId,
    publicId: image.publicId,
    version: image.version,
    url: image.secureUrl,
    alt,
    width: image.width,
    height: image.height,
    bytes: image.bytes,
    format: image.format,
  };
  try {
    await prisma.$transaction((tx) => insertMediaAtEnd(tx, media));
  } catch (error) {
    // Two uploads to one product at once can pick the same position: retry once at the new end.
    if (!isUniqueViolation(error)) throw error;
    await prisma.$transaction((tx) => insertMediaAtEnd(tx, media));
  }
}

/**
 * Streams a photo from memory to Cloudinary, then saves it after the product's last photo (the
 * first photo becomes the card photo). If saving fails, the uploaded file is deleted again so
 * Cloudinary never keeps a photo the database doesn't know about.
 */
export async function uploadMedia(
  productId: string,
  file: Buffer,
  alt: string,
): Promise<AdminProductDetail> {
  if (!(await productExists(productId))) throw new NotFoundError(PRODUCT_NOT_FOUND);

  const image = await uploadProductImage(file, productId);
  try {
    await saveUploadedImage(productId, image, alt);
  } catch (error) {
    await destroyProductImage(image.publicId);
    throw error;
  }
  return readProduct(productId);
}

export async function updateMediaAltText(
  productId: string,
  mediaId: string,
  alt: string,
): Promise<AdminProductDetail> {
  if (!(await updateMediaAlt(productId, mediaId, alt))) throw new NotFoundError(MEDIA_NOT_FOUND);
  return readProduct(productId);
}

/** Puts the product's photos in the given order; the first becomes the card photo. */
export async function reorderMedia(
  productId: string,
  mediaIds: string[],
): Promise<AdminProductDetail> {
  if (!(await productExists(productId))) throw new NotFoundError(PRODUCT_NOT_FOUND);

  await prisma.$transaction(async (tx) => {
    const current = await listMediaIds(productId, tx);
    const sameSet =
      current.length === mediaIds.length && mediaIds.every((id) => current.includes(id));
    if (!sameSet) {
      throw new ConflictError('The photos changed since the page loaded. Reload and try again.');
    }
    await setMediaOrder(tx, productId, mediaIds);
  });
  return readProduct(productId);
}

/**
 * Deletes a photo and closes the gap, so position 0 (the card photo) stays filled. The file is
 * removed from Cloudinary after the database change commits; old seed photos only lose the row.
 */
export async function deleteMedia(productId: string, mediaId: string): Promise<AdminProductDetail> {
  const media = await prisma.$transaction(async (tx) => {
    const found = await findMedia(productId, mediaId, tx);
    if (!found) throw new NotFoundError(MEDIA_NOT_FOUND);
    await deleteMediaRow(tx, found.id);
    await setMediaOrder(tx, productId, await listMediaIds(productId, tx));
    return found;
  });

  if (media.publicId) await destroyProductImage(media.publicId);
  return readProduct(productId);
}
