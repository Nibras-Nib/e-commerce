import type { CategorySlug, ProductSort } from '@ecommerce/shared';

import type { Prisma } from '../generated/prisma/client.js';
import { toDbCategory } from '../lib/category.js';
import { prisma } from '../lib/prisma.js';

/** Only what a product card needs: the card image and each size's stock. */
const productCardSelect = {
  id: true,
  slug: true,
  name: true,
  category: true,
  priceCents: true,
  images: { where: { position: 0 }, take: 1, select: { url: true, alt: true } },
  variants: { orderBy: { sku: 'asc' }, select: { size: true, stock: true } },
} as const satisfies Prisma.ProductSelect;

export type ProductCardRow = Prisma.ProductGetPayload<{ select: typeof productCardSelect }>;

/** Every sort ends on `id`, so rows with equal prices never swap between pages. */
const ORDER_BY: Record<ProductSort, Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'asc' }],
  'price-asc': [{ priceCents: 'asc' }, { id: 'asc' }],
  'price-desc': [{ priceCents: 'desc' }, { id: 'asc' }],
};

export type ListActiveProductsInput = {
  category?: CategorySlug;
  sort: ProductSort;
  skip: number;
  take: number;
};

/** Active (non-archived) products for the public catalog, with the total for pagination. */
export async function listActiveProducts(
  input: ListActiveProductsInput,
): Promise<{ rows: ProductCardRow[]; total: number }> {
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    ...(input.category ? { category: toDbCategory(input.category) } : {}),
  };

  const [rows, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: ORDER_BY[input.sort],
      skip: input.skip,
      take: input.take,
      select: productCardSelect,
    }),
    prisma.product.count({ where }),
  ]);

  return { rows, total };
}
