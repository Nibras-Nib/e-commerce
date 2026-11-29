/**
 * One-off: converts the store's product photos into web-sized WebP files for the catalog
 * and writes the manifest the seed script reads.
 *
 *   npm run catalog:import -w @ecommerce/server -- "C:\path\to\product images"
 *
 * Each sub-folder is one category. Files are sorted by name and numbered per category, so
 * re-running with the same photos produces the same file names and the same seed.
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { CategorySlug } from '@ecommerce/shared';
import sharp from 'sharp';

/** Source folder name → category slug. Folder names are the store's own (including "Anket"). */
const FOLDER_TO_CATEGORY: Record<string, CategorySlug> = {
  Anket: 'anklets',
  Bangle: 'bangles',
  'Belly Chain': 'belly-chains',
  Bracelet: 'bracelets',
  Combo: 'combos',
  Necklace: 'necklaces',
  Ring: 'rings',
};

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MAX_EDGE_PX = 1000;
const WEBP_QUALITY = 78;

const SERVER_DIR = path.join(import.meta.dirname, '..');
const OUTPUT_DIR = path.join(SERVER_DIR, '..', 'client', 'public', 'images', 'products');
const MANIFEST_FILE = path.join(SERVER_DIR, 'prisma', 'seed-data', 'catalog-manifest.json');

export type ManifestEntry = { category: CategorySlug; image: string };

async function listImages(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true });
  return entries
    .filter(
      (entry) => entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()),
    )
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en'));
}

async function convert(source: string, target: string): Promise<void> {
  await sharp(source)
    .autoOrient()
    .resize({ width: MAX_EDGE_PX, height: MAX_EDGE_PX, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: WEBP_QUALITY })
    .toFile(target);
}

async function main(): Promise<void> {
  const sourceRoot = process.argv[2];
  if (!sourceRoot) {
    throw new Error('Usage: npm run catalog:import -w @ecommerce/server -- "<photo folder>"');
  }

  const manifest: ManifestEntry[] = [];

  for (const [folder, category] of Object.entries(FOLDER_TO_CATEGORY)) {
    const files = await listImages(path.join(sourceRoot, folder));
    const categoryDir = path.join(OUTPUT_DIR, category);
    await rm(categoryDir, { recursive: true, force: true });
    await mkdir(categoryDir, { recursive: true });

    for (const [index, file] of files.entries()) {
      const name = `${category}-${String(index + 1).padStart(2, '0')}.webp`;
      await convert(path.join(sourceRoot, folder, file), path.join(categoryDir, name));
      manifest.push({ category, image: `/images/products/${category}/${name}` });
    }
    console.log(`${folder} → ${category}: ${files.length} images`);
  }

  await mkdir(path.dirname(MANIFEST_FILE), { recursive: true });
  await writeFile(MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Wrote ${manifest.length} entries to ${path.relative(process.cwd(), MANIFEST_FILE)}`);
}

await main();
