/**
 * Seeds the placeholder catalog: one product per photo in seed-data/catalog-manifest.json
 * (written by scripts/import-product-images.ts). Names, prices, sizes and stock are
 * placeholders until real product data exists.
 *
 *   npx prisma db seed        (from server/)
 *
 * Safe to re-run: categories upsert by slug (existing ones are left as admins edited them),
 * products by slug, media by (product, position), variants by SKU.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { categorySlugSchema } from '@ecommerce/shared';
import type { CategorySlug } from '@ecommerce/shared';
import { z } from 'zod';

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

/**
 * The storefront categories, in catalog filter order. The migration that created the
 * `categories` table inserts the same rows; this keeps a fresh or reset database complete.
 */
const CATEGORY_ROWS: { slug: CategorySlug; name: string }[] = [
  { slug: 'rings', name: 'Rings' },
  { slug: 'necklaces', name: 'Necklaces' },
  { slug: 'earrings', name: 'Earrings' },
  { slug: 'bracelets', name: 'Bracelets' },
  { slug: 'bangles', name: 'Bangles' },
  { slug: 'anklets', name: 'Anklets' },
  { slug: 'belly-chains', name: 'Belly chains' },
  { slug: 'combos', name: 'Combos' },
];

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

/**
 * Roughly one size in five is sold out and some have only 1–3 left, so the catalog and the
 * product page show every stock state.
 */
function placeholderStock(productIndex: number, sizeIndex: number): number {
  return (productIndex + sizeIndex * 3) % 5 === 0 ? 0 : 1 + ((productIndex + sizeIndex) % 12);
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

/** Images per product: its own photo, then the next ones in its category (placeholders). */
const GALLERY_SIZE = 3;

/**
 * The product's own photo first, then the next photos in the same category, wrapping around.
 * Placeholder until each product has its own set of photos (docs/database.md).
 */
function galleryFor(entry: ManifestEntry, categoryImages: string[]): string[] {
  const start = Math.max(categoryImages.indexOf(entry.image), 0);
  const count = Math.min(GALLERY_SIZE, categoryImages.length);
  return Array.from(
    { length: count },
    (_, offset) => categoryImages[(start + offset) % categoryImages.length] ?? entry.image,
  );
}

async function seedProduct(
  entry: ManifestEntry,
  number: number,
  order: number,
  gallery: string[],
): Promise<void> {
  const seed = CATEGORY_SEED[entry.category];
  const slug = `${entry.category}-${pad(number)}`;
  const name = `${seed.label} No. ${pad(number)}`;
  const createdAt = new Date(NOW - order * 60_000);
  const data = {
    name,
    description: `A ${seed.label.toLowerCase()} from the Jewelt collection. Placeholder description until the real product copy is written.`,
    category: { connect: { slug: entry.category } },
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

    for (const [position, url] of gallery.entries()) {
      const alt =
        position === 0
          ? `${name}, ${seed.label.toLowerCase()} in gold tone`
          : `${name}, view ${position + 1}`;
      await tx.productMedia.upsert({
        where: { productId_position: { productId: product.id, position } },
        create: { productId: product.id, position, url, alt },
        update: { url, alt },
      });
    }
    // A re-run with fewer images removes the leftovers.
    await tx.productMedia.deleteMany({
      where: { productId: product.id, position: { gte: gallery.length } },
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

/** Creates any missing category. Existing rows are not touched, so admin edits survive. */
async function seedCategories(): Promise<void> {
  for (const [position, { slug, name }] of CATEGORY_ROWS.entries()) {
    await prisma.category.upsert({
      where: { slug },
      create: { slug, name, position },
      update: {},
    });
  }
}

async function main(): Promise<void> {
  await seedCategories();

  const manifest = manifestSchema.parse(JSON.parse(await readFile(MANIFEST_FILE, 'utf8')));
  const ordered = interleave(manifest);

  const imagesByCategory = new Map<CategorySlug, string[]>();
  for (const entry of manifest) {
    imagesByCategory.set(entry.category, [
      ...(imagesByCategory.get(entry.category) ?? []),
      entry.image,
    ]);
  }

  for (const [order, { entry, number }] of ordered.entries()) {
    const gallery = galleryFor(entry, imagesByCategory.get(entry.category) ?? [entry.image]);
    await seedProduct(entry, number, order, gallery);
  }

  console.log(`Seeded ${ordered.length} products.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
