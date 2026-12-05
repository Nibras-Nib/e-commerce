import { categorySlugSchema } from '@ecommerce/shared';
import type { CategorySlug } from '@ecommerce/shared';

/**
 * Categories are rows in `categories` now, but the API still speaks the fixed slug list in
 * `categorySlugSchema` until admins can create new ones (docs/cloudinary.md). A slug outside
 * that list means the data and the code disagree, so it's a server error, not a client one.
 */
export function toCategorySlug(slug: string): CategorySlug {
  const parsed = categorySlugSchema.safeParse(slug);
  if (!parsed.success) throw new Error(`Unknown category slug in the database: "${slug}"`);
  return parsed.data;
}
