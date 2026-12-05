import type { AdminProductState } from '@ecommerce/shared';

import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';

// Admin-only queries (docs/admin.md): archived products included, exact stock visible.
// Never import this file from a customer route.

type Tx = Prisma.TransactionClient;
type Db = Tx | typeof prisma;

/** Positions are moved out of the way first, so renumbering never trips the unique index. */
const POSITION_SHIFT = 1000;

// ─── Categories ──────────────────────────────────────────────────────────────

export async function listCategories(): Promise<
  { id: string; slug: string; name: string; isActive: boolean }[]
> {
  return prisma.category.findMany({
    orderBy: [{ position: 'asc' }, { name: 'asc' }],
    select: { id: true, slug: true, name: true, isActive: true },
  });
}

export async function categoryExists(categoryId: string, db: Db = prisma): Promise<boolean> {
  const found = await db.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  return found !== null;
}

// ─── Products ────────────────────────────────────────────────────────────────

export type AdminProductFilters = { q?: string; categoryId?: string; state: AdminProductState };

function toWhere(filters: AdminProductFilters): Prisma.ProductWhereInput {
  return {
    ...(filters.state === 'active' ? { isActive: true } : {}),
    ...(filters.state === 'archived' ? { isActive: false } : {}),
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    ...(filters.q
      ? {
          OR: [
            { name: { contains: filters.q, mode: 'insensitive' } },
            { slug: { contains: filters.q.toLowerCase() } },
            { variants: { some: { sku: { contains: filters.q.toUpperCase() } } } },
          ],
        }
      : {}),
  };
}

const categoryRefSelect = { select: { id: true, slug: true, name: true } } as const;

const adminProductSummarySelect = {
  id: true,
  slug: true,
  name: true,
  priceCents: true,
  isActive: true,
  updatedAt: true,
  category: categoryRefSelect,
  media: { where: { position: 0 }, take: 1, select: { url: true } },
  variants: { select: { stock: true } },
} as const satisfies Prisma.ProductSelect;

export type AdminProductSummaryRow = Prisma.ProductGetPayload<{
  select: typeof adminProductSummarySelect;
}>;

/** A page of all products, archived included, most recently changed first. */
export async function listAllProducts(
  filters: AdminProductFilters,
  page: { skip: number; take: number },
): Promise<{ rows: AdminProductSummaryRow[]; total: number }> {
  const where = toWhere(filters);
  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      skip: page.skip,
      take: page.take,
      select: adminProductSummarySelect,
    }),
    prisma.product.count({ where }),
  ]);
  return { rows, total };
}

const adminProductDetailSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  priceCents: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  category: categoryRefSelect,
  variants: {
    orderBy: [{ createdAt: 'asc' }, { sku: 'asc' }],
    select: { id: true, size: true, sku: true, stock: true, priceOverrideCents: true },
  },
  media: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      type: true,
      url: true,
      alt: true,
      position: true,
      width: true,
      height: true,
      publicId: true,
    },
  },
} as const satisfies Prisma.ProductSelect;

export type AdminProductDetailRow = Prisma.ProductGetPayload<{
  select: typeof adminProductDetailSelect;
}>;

export async function findProductDetail(
  productId: string,
  db: Db = prisma,
): Promise<AdminProductDetailRow | null> {
  return db.product.findUnique({ where: { id: productId }, select: adminProductDetailSelect });
}

export async function productExists(productId: string, db: Db = prisma): Promise<boolean> {
  const found = await db.product.findUnique({ where: { id: productId }, select: { id: true } });
  return found !== null;
}

/** True if another product (not `exceptId`) already uses the slug. */
export async function slugTaken(
  slug: string,
  exceptId?: string,
  db: Db = prisma,
): Promise<boolean> {
  const found = await db.product.findFirst({
    where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true },
  });
  return found !== null;
}

/** The SKUs from `skus` that some variant (other than `exceptVariantId`) already uses. */
export async function takenSkus(
  skus: string[],
  exceptVariantId?: string,
  db: Db = prisma,
): Promise<Set<string>> {
  const rows = await db.productVariant.findMany({
    where: { sku: { in: skus }, ...(exceptVariantId ? { id: { not: exceptVariantId } } : {}) },
    select: { sku: true },
  });
  return new Set(rows.map((row) => row.sku));
}

/** True if the product already has this size (case-insensitive), other than `exceptVariantId`. */
export async function sizeTaken(
  productId: string,
  size: string,
  exceptVariantId?: string,
  db: Db = prisma,
): Promise<boolean> {
  const found = await db.productVariant.findFirst({
    where: {
      productId,
      size: { equals: size, mode: 'insensitive' },
      ...(exceptVariantId ? { id: { not: exceptVariantId } } : {}),
    },
    select: { id: true },
  });
  return found !== null;
}

export type NewProduct = {
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  priceCents: number;
  isActive: boolean;
  variants: { size: string; sku: string; stock: number; priceOverrideCents: number | null }[];
};

/** Creates a product with its sizes. Returns the new id. */
export async function createProductWithVariants(tx: Tx, product: NewProduct): Promise<string> {
  const { variants, ...fields } = product;
  const created = await tx.product.create({
    data: { ...fields, variants: { create: variants } },
    select: { id: true },
  });
  return created.id;
}

export type ProductChanges = Partial<Omit<NewProduct, 'variants'>>;

/** Updates a product's own fields. Returns false if it doesn't exist. */
export async function updateProductFields(
  productId: string,
  changes: ProductChanges,
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.product.updateMany({ where: { id: productId }, data: changes });
  return count === 1;
}

// ─── Variants ────────────────────────────────────────────────────────────────

export async function createVariant(
  productId: string,
  variant: NewProduct['variants'][number],
  db: Db = prisma,
): Promise<void> {
  await db.productVariant.create({ data: { productId, ...variant }, select: { id: true } });
}

export type VariantChanges = {
  size?: string;
  sku?: string;
  priceOverrideCents?: number | null;
};

/** Updates a size of this product. False if the variant isn't one of the product's. */
export async function updateVariantFields(
  productId: string,
  variantId: string,
  changes: VariantChanges,
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.productVariant.updateMany({
    where: { id: variantId, productId },
    data: changes,
  });
  return count === 1;
}

/**
 * Sets stock only if it's still what the admin started from, so a sale made while the form was
 * open isn't overwritten (docs/admin.md). False when the stock changed or the variant is gone.
 */
export async function setStockIfUnchanged(
  productId: string,
  variantId: string,
  expectedStock: number,
  stock: number,
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.productVariant.updateMany({
    where: { id: variantId, productId, stock: expectedStock },
    data: { stock },
  });
  return count === 1;
}

export async function variantBelongsTo(
  productId: string,
  variantId: string,
  db: Db = prisma,
): Promise<boolean> {
  const found = await db.productVariant.findFirst({
    where: { id: variantId, productId },
    select: { id: true },
  });
  return found !== null;
}

export async function countVariants(productId: string, db: Db = prisma): Promise<number> {
  return db.productVariant.count({ where: { productId } });
}

/**
 * Removes a size. Cart lines holding it go too (cascade); past order items keep their snapshot
 * and lose only the reference (SetNull). Returns false if it isn't one of the product's sizes.
 */
export async function deleteVariant(
  productId: string,
  variantId: string,
  db: Db = prisma,
): Promise<boolean> {
  const { count } = await db.productVariant.deleteMany({ where: { id: variantId, productId } });
  return count === 1;
}

// ─── Media ───────────────────────────────────────────────────────────────────

export type NewMedia = {
  productId: string;
  publicId: string;
  version: number;
  url: string;
  alt: string;
  width: number;
  height: number;
  bytes: number;
  format: string;
};

/** Adds a photo after the product's last one; the first photo becomes the card photo (0). */
export async function insertMediaAtEnd(tx: Tx, media: NewMedia): Promise<void> {
  const last = await tx.productMedia.findFirst({
    where: { productId: media.productId },
    orderBy: { position: 'desc' },
    select: { position: true },
  });
  await tx.productMedia.create({
    data: { ...media, type: 'IMAGE', position: last ? last.position + 1 : 0 },
    select: { id: true },
  });
}

export async function findMedia(
  productId: string,
  mediaId: string,
  db: Db = prisma,
): Promise<{ id: string; publicId: string | null } | null> {
  return db.productMedia.findFirst({
    where: { id: mediaId, productId },
    select: { id: true, publicId: true },
  });
}

export async function listMediaIds(productId: string, db: Db = prisma): Promise<string[]> {
  const rows = await db.productMedia.findMany({
    where: { productId },
    orderBy: { position: 'asc' },
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

/** Gives the product's media positions 0..n-1 in the order of `orderedIds`. */
export async function setMediaOrder(
  tx: Tx,
  productId: string,
  orderedIds: string[],
): Promise<void> {
  await tx.productMedia.updateMany({
    where: { productId },
    data: { position: { increment: POSITION_SHIFT } },
  });
  for (const [position, id] of orderedIds.entries()) {
    await tx.productMedia.update({ where: { id }, data: { position }, select: { id: true } });
  }
}

export async function deleteMediaRow(tx: Tx, mediaId: string): Promise<void> {
  await tx.productMedia.delete({ where: { id: mediaId }, select: { id: true } });
}

/** Updates a photo's alt text. False if the photo isn't one of the product's. */
export async function updateMediaAlt(
  productId: string,
  mediaId: string,
  alt: string,
): Promise<boolean> {
  const { count } = await prisma.productMedia.updateMany({
    where: { id: mediaId, productId },
    data: { alt },
  });
  return count === 1;
}
