import type { CategorySlug } from '@ecommerce/shared';

/** How each category is named in the storefront. */
export const categoryLabels: Record<CategorySlug, string> = {
  rings: 'Rings',
  earrings: 'Earrings',
  necklaces: 'Necklaces',
  bracelets: 'Bracelets',
  bangles: 'Bangles',
  'belly-chains': 'Belly chains',
  anklets: 'Anklets',
  combos: 'Combos',
};

/** Order of the catalog's category filter. */
export const catalogCategories: CategorySlug[] = [
  'rings',
  'necklaces',
  'earrings',
  'bracelets',
  'bangles',
  'anklets',
  'belly-chains',
  'combos',
];

export type CategoryTile = {
  slug: CategorySlug;
  label: string;
};

/** The six slots of the home page category tray. */
export const categories: CategoryTile[] = (
  ['rings', 'earrings', 'necklaces', 'bracelets', 'belly-chains', 'anklets'] as const
).map((slug) => ({ slug, label: categoryLabels[slug] }));
