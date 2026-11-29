import { z } from 'zod';

import { paginated } from './api.js';

export const categorySlugSchema = z.enum([
  'rings',
  'earrings',
  'necklaces',
  'bracelets',
  'bangles',
  'belly-chains',
  'anklets',
  'combos',
]);
export type CategorySlug = z.infer<typeof categorySlugSchema>;

/** One size of a product as the public sees it: available or not, never the stock count. */
export const productSizeSchema = z.object({
  size: z.string().min(1),
  inStock: z.boolean(),
});
export type ProductSize = z.infer<typeof productSizeSchema>;

/** A product as shown in lists and grids: one `GET /api/v1/products` item. */
export const productSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  category: categorySlugSchema,
  priceCents: z.int().positive(),
  imageUrl: z.string().min(1),
  imageAlt: z.string().min(1),
  sizes: z.array(productSizeSchema),
});
export type ProductSummary = z.infer<typeof productSummarySchema>;

export const productSortSchema = z.enum(['newest', 'price-asc', 'price-desc']);
export type ProductSort = z.infer<typeof productSortSchema>;

export const PRODUCT_PAGE_SIZE_DEFAULT = 24;
export const PRODUCT_PAGE_SIZE_MAX = 48;

/** Query string of `GET /api/v1/products`. Values arrive as strings, so numbers are coerced. */
export const productListQuerySchema = z.object({
  category: categorySlugSchema.optional(),
  sort: productSortSchema.default('newest'),
  page: z.coerce.number<string | number>().int().min(1).default(1),
  pageSize: z.coerce
    .number<string | number>()
    .int()
    .min(1)
    .max(PRODUCT_PAGE_SIZE_MAX)
    .default(PRODUCT_PAGE_SIZE_DEFAULT),
});
export type ProductListQuery = z.infer<typeof productListQuerySchema>;
export type ProductListQueryInput = z.input<typeof productListQuerySchema>;

export const productListSchema = paginated(productSummarySchema);
export type ProductList = z.infer<typeof productListSchema>;
