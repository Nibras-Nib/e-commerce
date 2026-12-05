import type { CategorySlug, ProductSort } from '@ecommerce/shared';

import type { Prisma } from '../generated/prisma/client.js';
import { prisma } from '../lib/prisma.js';

/** Only what a product card needs: the card image and each size's stock. */
const productCardSelect = {
  id: true,
  slug: true,
  name: true,
  category: { select: { slug: true } },
  priceCents: true,
  // Position 0 is always a photo (CHECK product_media_card_is_image).
  media: { where: { position: 0 }, take: 1, select: { url: true, alt: true } },
  variants: { orderBy: { sku: 'asc' }, select: { size: true, stock: true } },
} as const satisfies Prisma.ProductSelect;

export type ProductCardRow = Prisma.ProductGetPayload<{ select: typeof productCardSelect }>;

/** Every sort ends on `id`, so rows with equal prices never swap between pages. */
const ORDER_BY: Record<ProductSort, Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'asc' }],
  'price-asc': [{ priceCents: 'asc' }, { id: 'asc' }],
  'price-desc': [{ priceCents: 'desc' }, { id: 'asc' }],
};

/**
 * Everything the product page needs: its photos in order and each size's stock and price.
 * Videos are left out until the gallery can play them.
 */
const productDetailSelect = {
  id: true,
  slug: true,
  name: true,
  category: { select: { slug: true } },
  description: true,
  priceCents: true,
  media: {
    where: { type: 'IMAGE' },
    orderBy: { position: 'asc' },
    select: { url: true, alt: true },
  },
  variants: {
    orderBy: { sku: 'asc' },
    select: { id: true, size: true, stock: true, priceOverrideCents: true },
  },
} as const satisfies Prisma.ProductSelect;

export type ProductDetailRow = Prisma.ProductGetPayload<{ select: typeof productDetailSelect }>;

/** An active product by slug, or null if it doesn't exist or is archived. */
export async function findActiveProductBySlug(slug: string): Promise<ProductDetailRow | null> {
  return prisma.product.findFirst({
    where: { slug, isActive: true },
    select: productDetailSelect,
  });
}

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
    ...(input.category ? { category: { slug: input.category } } : {}),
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
