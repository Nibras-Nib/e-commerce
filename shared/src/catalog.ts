import { z } from 'zod';

export const categorySlugSchema = z.enum([
  'rings',
  'earrings',
  'necklaces',
  'bracelets',
  'belly-chains',
  'anklets',
]);
export type CategorySlug = z.infer<typeof categorySlugSchema>;

/** A product as shown in lists and strips; the future `GET /api/v1/products` list item. */
export const productSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  category: categorySlugSchema,
  priceCents: z.int().positive(),
  imageUrl: z.string().min(1),
  imageAlt: z.string().min(1),
});
export type ProductSummary = z.infer<typeof productSummarySchema>;
