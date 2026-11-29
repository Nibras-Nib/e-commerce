/**
 * Seeds the placeholder catalog: one product per photo in seed-data/catalog-manifest.json
 * (written by scripts/import-product-images.ts). Names, prices, sizes and stock are
 * placeholders until real product data exists.
 *
 *   npx prisma db seed        (from server/)
 *
 * Safe to re-run: products upsert by slug, images by (product, position), variants by SKU.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { categorySlugSchema } from '@ecommerce/shared';
import type { CategorySlug } from '@ecommerce/shared';
import { z } from 'zod';

import { toDbCategory } from '../src/lib/category.js';
import { prisma } from '../src/lib/prisma.js';

const MANIFEST_FILE = path.join(import.meta.dirname, 'seed-data', 'catalog-manifest.json');

const manifestSchema = z.array(
  z.object({ category: categorySlugSchema, image: z.string().startsWith('/images/products/') }),
);
type ManifestEntry = z.infer<typeof manifestSchema>[number];

type CategorySeed = {
  label: string;
  /** Placeholder price band in whole taka; each product gets a step inside it. */
  minTaka: number;
  maxTaka: number;
  /** Rings use US sizes; everything else is length in cm (docs/database.md). */
  sizes: string[];
};

const CATEGORY_SEED: Record<CategorySlug, CategorySeed> = {
  rings: { label: 'Gold Ring', minTaka: 650, maxTaka: 1800, sizes: ['6', '7', '8'] },
  earrings: { label: 'Gold Earrings', minTaka: 550, maxTaka: 1500, sizes: ['One size'] },
  necklaces: { label: 'Gold Necklace', minTaka: 1200, maxTaka: 3500, sizes: ['40 cm', '45 cm'] },
  bracelets: { label: 'Gold Bracelet', minTaka: 800, maxTaka: 2400, sizes: ['16 cm', '18 cm'] },
  bangles: { label: 'Gold Bangle', minTaka: 900, maxTaka: 2600, sizes: ['16 cm', '18 cm'] },
  'belly-chains': {
    label: 'Belly Chain',
    minTaka: 1400,
    maxTaka: 2900,
    sizes: ['80 cm', '90 cm'],
  },
  anklets: { label: 'Gold Anklet', minTaka: 600, maxTaka: 1900, sizes: ['23 cm', '25 cm'] },
  combos: { label: 'Jewelry Combo', minTaka: 2200, maxTaka: 4800, sizes: ['One size'] },
};

const PRICE_STEP_TAKA = 50;
const NOW = Date.now();

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** A deterministic price inside the category's band, rounded to 50 taka, in cents (paisa). */
function placeholderPriceCents(seed: CategorySeed, index: number): number {
  const steps = Math.floor((seed.maxTaka - seed.minTaka) / PRICE_STEP_TAKA);
  const step = (index * 7) % (steps + 1);
  return (seed.minTaka + step * PRICE_STEP_TAKA) * 100;
}

/** Roughly one size in five is sold out, so the catalog shows both states. */
function placeholderStock(productIndex: number, sizeIndex: number): number {
  return (productIndex + sizeIndex * 3) % 5 === 0 ? 0 : 3 + ((productIndex + sizeIndex) % 10);
}

/**
 * Interleaves categories (ring, necklace, anklet, ring, …) and gives each product a
 * descending createdAt, so "newest first" shows a mix rather than one category.
 */
function interleave(entries: ManifestEntry[]): { entry: ManifestEntry; number: number }[] {
  const byCategory = new Map<CategorySlug, ManifestEntry[]>();
  for (const entry of entries) {
    byCategory.set(entry.category, [...(byCategory.get(entry.category) ?? []), entry]);
  }

  const result: { entry: ManifestEntry; number: number }[] = [];
  const longest = Math.max(...[...byCategory.values()].map((list) => list.length));
  for (let i = 0; i < longest; i += 1) {
    for (const list of byCategory.values()) {
      const entry = list[i];
      if (entry) result.push({ entry, number: i + 1 });
    }
  }
  return result;
}

async function seedProduct(entry: ManifestEntry, number: number, order: number): Promise<void> {
  const seed = CATEGORY_SEED[entry.category];
  const slug = `${entry.category}-${pad(number)}`;
  const name = `${seed.label} No. ${pad(number)}`;
  const createdAt = new Date(NOW - order * 60_000);
  const data = {
    name,
    description: `A ${seed.label.toLowerCase()} from the Jewelt collection. Placeholder description until the real product copy is written.`,
    category: toDbCategory(entry.category),
    priceCents: placeholderPriceCents(seed, number),
    isActive: true,
    createdAt,
  };

  await prisma.$transaction(async (tx) => {
    const product = await tx.product.upsert({
      where: { slug },
      create: { slug, ...data },
      update: data,
      select: { id: true },
    });

    const image = { url: entry.image, alt: `${name}, ${seed.label.toLowerCase()} in gold tone` };
    await tx.productImage.upsert({
      where: { productId_position: { productId: product.id, position: 0 } },
      create: { productId: product.id, position: 0, ...image },
      update: image,
    });

    for (const [sizeIndex, size] of seed.sizes.entries()) {
      // The SKU encodes the size order, so variants list in that order (ORDER BY sku).
      const sku = `${slug}-s${sizeIndex + 1}`.toUpperCase();
      const variant = { size, stock: placeholderStock(number, sizeIndex) };
      await tx.productVariant.upsert({
        where: { sku },
        create: { productId: product.id, sku, ...variant },
        update: variant,
      });
    }
  });
}

async function main(): Promise<void> {
  const manifest = manifestSchema.parse(JSON.parse(await readFile(MANIFEST_FILE, 'utf8')));
  const ordered = interleave(manifest);

  for (const [order, { entry, number }] of ordered.entries()) {
    await seedProduct(entry, number, order);
  }

  console.log(`Seeded ${ordered.length} products.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
