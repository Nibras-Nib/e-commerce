import { LOW_STOCK_THRESHOLD } from '@ecommerce/shared';
import type {
  ProductDetail,
  ProductList,
  ProductListQuery,
  ProductSummary,
  ProductVariant,
} from '@ecommerce/shared';

import { toCategorySlug } from '../lib/category.js';
import { NotFoundError } from '../lib/errors.js';
import type { ProductCardRow, ProductDetailRow } from '../models/product-model.js';
import { findActiveProductBySlug, listActiveProducts } from '../models/product-model.js';

/** Shown if a product has no card image yet, so the grid never breaks. */
const FALLBACK_IMAGE = { url: '/favicon.svg', alt: 'Jewelt' };

/** Maps a row to the public shape: in/out of stock per size, never the stock count. */
export function toProductSummary(row: ProductCardRow): ProductSummary {
  const image = row.media[0] ?? FALLBACK_IMAGE;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: toCategorySlug(row.category.slug),
    priceCents: row.priceCents,
    imageUrl: image.url,
    imageAlt: image.alt,
    sizes: row.variants.map((variant) => ({ size: variant.size, inStock: variant.stock > 0 })),
  };
}

/**
 * Maps a variant to its public shape. Exact stock never leaves the server: only whether the
 * size is in stock, and how many are left once it drops to LOW_STOCK_THRESHOLD or fewer.
 */
export function toProductVariant(
  variant: ProductDetailRow['variants'][number],
  productPriceCents: number,
): ProductVariant {
  const isLow = variant.stock > 0 && variant.stock <= LOW_STOCK_THRESHOLD;
  return {
    id: variant.id,
    size: variant.size,
    priceCents: variant.priceOverrideCents ?? productPriceCents,
    inStock: variant.stock > 0,
    ...(isLow ? { onlyLeft: variant.stock } : {}),
  };
}

/** One active product for its page. Missing or archived: 404 (the same response for both). */
export async function getProductBySlug(slug: string): Promise<ProductDetail> {
  const row = await findActiveProductBySlug(slug);
  if (!row) throw new NotFoundError("We couldn't find that piece.");

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: toCategorySlug(row.category.slug),
    description: row.description,
    priceCents: row.priceCents,
    images: row.media.length > 0 ? row.media : [FALLBACK_IMAGE],
    variants: row.variants.map((variant) => toProductVariant(variant, row.priceCents)),
  };
}

/** One page of the public catalog. A page past the end is an empty list, not an error. */
export async function listProducts(query: ProductListQuery): Promise<ProductList> {
  const { rows, total } = await listActiveProducts({
    category: query.category,
    sort: query.sort,
    skip: (query.page - 1) * query.pageSize,
    take: query.pageSize,
  });

  return {
    items: rows.map(toProductSummary),
    page: query.page,
    pageSize: query.pageSize,
    total,
  };
}
