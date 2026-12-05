-- Cloudinary media and admin-managed categories (docs/cloudinary.md).
-- Hand-written: Prisma's generated SQL would drop products.category and product_images and lose
-- data. Here the enum becomes a table and product_images is renamed, so every row is kept.
-- One transaction: if any step fails, nothing changes.

BEGIN;

-- 1. Categories table, filled from the old enum values (stored as slugs).
--    position follows the catalog filter order. ids come from Prisma (@default(uuid())), so the
--    column has no database default; the seed rows get gen_random_uuid() here.
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "image_public_id" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");
CREATE INDEX "categories_is_active_position_idx" ON "categories"("is_active", "position");

INSERT INTO "categories" ("id", "slug", "name", "position", "updated_at") VALUES
    (gen_random_uuid(), 'rings', 'Rings', 0, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'necklaces', 'Necklaces', 1, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'earrings', 'Earrings', 2, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'bracelets', 'Bracelets', 3, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'bangles', 'Bangles', 4, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'anklets', 'Anklets', 5, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'belly-chains', 'Belly chains', 6, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'combos', 'Combos', 7, CURRENT_TIMESTAMP);

-- 2. Point every product at its category row, then drop the enum column and type.
ALTER TABLE "products" ADD COLUMN "category_id" UUID;

UPDATE "products" AS p
SET "category_id" = c."id"
FROM "categories" AS c
WHERE c."slug" = p."category"::text;

-- Fails the whole migration if any product was left without a category.
ALTER TABLE "products" ALTER COLUMN "category_id" SET NOT NULL;

ALTER TABLE "products" ADD CONSTRAINT "products_category_id_fkey"
    FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

DROP INDEX "products_category_is_active_idx";
CREATE INDEX "products_category_id_is_active_idx" ON "products"("category_id", "is_active");

ALTER TABLE "products" DROP COLUMN "category";
DROP TYPE "Category";

-- 3. product_images becomes product_media: renamed in place, new columns added.
CREATE TYPE "MediaType" AS ENUM ('IMAGE', 'VIDEO');

ALTER TABLE "product_images" RENAME TO "product_media";
ALTER TABLE "product_media" RENAME CONSTRAINT "product_images_pkey" TO "product_media_pkey";
ALTER TABLE "product_media" RENAME CONSTRAINT "product_images_product_id_fkey" TO "product_media_product_id_fkey";
ALTER INDEX "product_images_product_id_position_key" RENAME TO "product_media_product_id_position_key";

ALTER TABLE "product_media"
    ADD COLUMN "type" "MediaType" NOT NULL DEFAULT 'IMAGE',
    ADD COLUMN "public_id" TEXT,
    ADD COLUMN "version" INTEGER,
    ADD COLUMN "width" INTEGER,
    ADD COLUMN "height" INTEGER,
    ADD COLUMN "duration_ms" INTEGER,
    ADD COLUMN "bytes" INTEGER,
    ADD COLUMN "format" TEXT;

CREATE UNIQUE INDEX "product_media_public_id_key" ON "product_media"("public_id");

-- 4. Constraints Prisma can't express (docs/database.md).
ALTER TABLE "categories"
    ADD CONSTRAINT categories_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    ADD CONSTRAINT categories_name_not_blank CHECK (btrim(name) <> ''),
    ADD CONSTRAINT categories_position_non_negative CHECK (position >= 0);

ALTER TABLE "product_media"
    -- The product card image (position 0) must be a photo, not a video.
    ADD CONSTRAINT product_media_card_is_image CHECK (position <> 0 OR type = 'IMAGE'),
    -- Every video lives in Cloudinary; only the old local seed images may lack a public ID.
    ADD CONSTRAINT product_media_video_has_public_id CHECK (type = 'IMAGE' OR public_id IS NOT NULL),
    -- Duration only makes sense for a video.
    ADD CONSTRAINT product_media_duration_video_only CHECK (duration_ms IS NULL OR type = 'VIDEO'),
    ADD CONSTRAINT product_media_position_non_negative CHECK (position >= 0),
    ADD CONSTRAINT product_media_positive_numbers CHECK (
        (width IS NULL OR width > 0)
        AND (height IS NULL OR height > 0)
        AND (duration_ms IS NULL OR duration_ms > 0)
        AND (bytes IS NULL OR bytes > 0)
        AND (version IS NULL OR version > 0)
    );

COMMIT;
