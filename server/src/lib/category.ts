import type { CategorySlug } from '@ecommerce/shared';

import { Category } from '../generated/prisma/client.js';

/** The API speaks slugs (`belly-chains`); Prisma speaks enum names (`BELLY_CHAINS`). */
const SLUG_TO_CATEGORY: Record<CategorySlug, Category> = {
  rings: Category.RINGS,
  earrings: Category.EARRINGS,
  necklaces: Category.NECKLACES,
  bracelets: Category.BRACELETS,
  bangles: Category.BANGLES,
  'belly-chains': Category.BELLY_CHAINS,
  anklets: Category.ANKLETS,
  combos: Category.COMBOS,
};

const CATEGORY_TO_SLUG: Record<Category, CategorySlug> = {
  RINGS: 'rings',
  EARRINGS: 'earrings',
  NECKLACES: 'necklaces',
  BRACELETS: 'bracelets',
  BANGLES: 'bangles',
  BELLY_CHAINS: 'belly-chains',
  ANKLETS: 'anklets',
  COMBOS: 'combos',
};

export function toDbCategory(slug: CategorySlug): Category {
  return SLUG_TO_CATEGORY[slug];
}

export function toCategorySlug(category: Category): CategorySlug {
  return CATEGORY_TO_SLUG[category];
}
