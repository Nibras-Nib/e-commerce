import type { ProductList, ProductListQuery, ProductSummary } from '@ecommerce/shared';

import { toCategorySlug } from '../lib/category.js';
import type { ProductCardRow } from '../models/product-model.js';
import { listActiveProducts } from '../models/product-model.js';

/** Shown if a product has no card image yet, so the grid never breaks. */
const FALLBACK_IMAGE = { url: '/favicon.svg', alt: 'Jewelt' };

/** Maps a row to the public shape: in/out of stock per size, never the stock count. */
export function toProductSummary(row: ProductCardRow): ProductSummary {
  const image = row.images[0] ?? FALLBACK_IMAGE;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: toCategorySlug(row.category),
    priceCents: row.priceCents,
    imageUrl: image.url,
    imageAlt: image.alt,
    sizes: row.variants.map((variant) => ({ size: variant.size, inStock: variant.stock > 0 })),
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
