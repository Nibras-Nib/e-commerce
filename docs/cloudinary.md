# Cloudinary media setup

> **Status:** built for **photos**. Admins upload them on the product edit page
> ([admin.md](admin.md)); endpoints are in [api.md](api.md), the schema in
> [database.md](database.md). Videos, Cloudinary URL transformations and admin category
> management are **not built yet** (section 8).

Admins upload product photos from the admin area. Each photo goes **through our server**:

1. The browser sends the file to `POST /api/v1/admin/products/:id/media` (admins only).
2. **multer** holds it in memory and checks its type and size.
3. The **Cloudinary SDK** streams it to Cloudinary, into `<CLOUDINARY_ROOT_FOLDER>/products/<productId>`.
4. The server saves the result (public ID, URL, size) in `product_media`.

The API secret never leaves the server, and the browser never talks to Cloudinary directly.
Signed direct uploads (browser → Cloudinary) were considered and dropped for simplicity; they're
worth revisiting if videos are added, since large files would then skip our server.

---

## 1. Set up the Cloudinary account

You already have an account and a `JEWELT` folder. Here's what's left.

### 1.1 Find the cloud name, API key and API secret

1. Sign in at <https://console.cloudinary.com>.
2. **Cloud name:** shown on the Console home page (Programmable Media dashboard), at the top. It's
   also in **Settings → API Keys**. It's a short lowercase id such as `dxyz1234`. It isn't secret:
   it appears in every image URL.
3. **API key and API secret:** **Settings → API Keys**. The secret is hidden until you click the eye
   icon.
   - Treat the **API secret** like a password. Anyone who has it can upload, overwrite and delete
     every file in the account.
   - The **API key** is not secret on its own. The browser sends it with each upload.
   - You can create a second key pair for production later, so development and production can be
     rotated separately.

### 1.2 Check the folder mode

Accounts created since 2024 use **dynamic folders**. In that mode, a file's **folder** (where it
shows in the Media Library) and its **public ID** (the name in its URL) are separate things:

| Upload parameter | What it controls                                                                  |
| ---------------- | --------------------------------------------------------------------------------- |
| `asset_folder`   | Which folder the file shows in, for example `JEWELT/products/<productId>`.        |
| `public_id`      | The file's permanent name and the path in its URL. Slashes are allowed.           |
| `folder`         | Old parameter, kept for backward compatibility. **Don't use it** in dynamic mode. |

To check which mode you have, open **Settings → Product environment settings** (or look for
"Folder mode" in Settings). This doc assumes **dynamic** mode. In the older _fixed_ mode, the
folder is simply the start of the public ID. Our plan sets both the folder and the public ID
explicitly, so it works either way.

### 1.3 Plan limits

Your plan sets the maximum size of each file. Check it in **Settings → Usage** (or Account →
Usage limits). Free plans typically allow around 10 MB per image and 100 MB per video, but go by
what your Console shows. Any file over 100 MB has to be uploaded in chunks. We'll set our own,
lower limits (see 4.4) so admins don't upload huge camera originals by mistake.

---

## 2. Environment variables

Set these in `server/.env` (and in `server/.env.test`, with its own folder). `server/.env.example`
lists them with placeholder values.

```bash
# Cloudinary (product photos). Secret: server only, never VITE_.
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
# Top-level folder every upload goes into.
CLOUDINARY_ROOT_FOLDER=JEWELT
```

- **Never** put the secret, or anything else Cloudinary-related, in `client/.env` or a `VITE_`
  variable. The browser never talks to Cloudinary; it only displays the stored URLs.
- `server/src/config/env.ts` refuses to start the server if the cloud name, key or secret is
  missing. `CLOUDINARY_ROOT_FOLDER` defaults to `JEWELT` and must be a single folder name.
- If the secret is ever committed or pasted somewhere public, **regenerate it** in Settings → API
  Keys first, then update `.env`.

---

## 3. How an upload works

```
Admin browser                       Our server                                  Cloudinary
─────────────                       ──────────                                  ──────────
POST /admin/products/:id/media ───► requireAuth + requireAdmin (admin router)
multipart: file, alt                upload rate limit (60 / 15 min / admin)
                                    multer: memory only, 1 file, ≤ 8 MB,
                                      jpeg / png / webp
                                    validate alt text
                                    product exists?
                                    uploader.upload_stream(buffer) ─────────────► stores the file in
                                      resource_type: image                       <root>/products/<id>
                                      asset_folder: <root>/products/<id>
                                      public_id: jewelt/products/<id>/<uuid>
                                      allowed_formats: jpg, jpeg, png, webp
                                    ◄──────────────────────────────── public_id, version, secure_url,
                                                                       width, height, bytes, format
                                    insert product_media at the next position
                                      (fails? → destroy the file again)
◄─────────────────────────────────── the updated product
```

- The code is in `server/src/middleware/upload.ts` (multer) and `server/src/lib/cloudinary.ts`
  (`uploadProductImage`, `destroyProductImage`), called from `admin-product-service.ts`.
- The **server picks the public ID**, so an upload can never overwrite another file
  (`overwrite: false` too).
- `asset_folder` decides the Media Library folder in dynamic folder mode; the public ID decides
  the URL. They're set separately on purpose (section 1.2).
- Deleting a photo removes the database row first, then calls
  `uploader.destroy(publicId, { resource_type: 'image', invalidate: true })`. A failed delete is
  logged with the public ID for manual cleanup; the admin's action still succeeds.

## 4. Server checks

| Check               | Where                                                                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Admin only          | The admin router runs `requireAuth` + `requireAdmin` first ([auth.md](auth.md))                                                           |
| JSON-only exception | `require-json.ts` lets `multipart/form-data` through for this one route only. CSRF stays covered by the `SameSite=Lax` auth cookie        |
| Rate limit          | 60 uploads per 15 minutes per admin (`adminUploadRateLimit`)                                                                              |
| File type           | multer's file filter (jpeg, png, webp) → `400` (`file`); Cloudinary's `allowed_formats` checks the real format again                      |
| File size           | multer's `fileSize` limit (8 MB, `MEDIA_MAX_BYTES` in shared) → `413 PAYLOAD_TOO_LARGE`. The browser checks the same limit before sending |
| Alt text            | Required, up to 200 characters (`mediaAltBodySchema`)                                                                                     |
| Product exists      | Checked before uploading, so no file is sent for a missing product                                                                        |
| Orphans             | If saving the row fails, the uploaded file is destroyed straight away                                                                     |

The file is held in memory only for the length of the request, one file at a time. That's fine
for 8 MB photos; videos would need a different approach (streaming or signed direct uploads).

## 5. Showing photos on the site

- The stored `url` is Cloudinary's `secure_url`, and the API serves it as is. The old seed photos
  are local files (`/images/products/...`) with no `publicId`, and keep working.
- **Not built yet:** building resized URLs from `publicId` and `version` with transformations,
  e.g. `f_auto,q_auto,c_fill,w_600,h_600` for cards. `f_auto` serves AVIF or WebP where
  supported; `q_auto` picks the quality. Worth adding once real photos are large.

---

## 6. New schema

Two changes:

- **Product photos become product media.** Images and videos share one table, so a product page can
  show them in the order the admin chooses.
- **Categories become a table.** Today `Category` is a fixed Postgres enum, so adding or renaming a
  category needs a code change and a migration. Admins can't manage it. A `categories` table fixes
  that.

### 6.1 Prisma models (proposal)

```prisma
enum MediaType {
  IMAGE
  VIDEO
}

// Replaces the Category enum. Admins create, rename, reorder and hide categories.
model Category {
  id          String   @id @default(uuid()) @db.Uuid
  slug        String   @unique // used in URLs and the API (`belly-chains`); lowercase letters, digits, hyphens
  name        String // shown in the storefront (`Belly chains`)
  description String?
  position    Int      @default(0) // order in the category tray and footer
  isActive    Boolean  @default(true) @map("is_active") // hidden from the storefront when false
  imagePublicId String? @map("image_public_id") // optional cover image in Cloudinary
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz
  updatedAt   DateTime @updatedAt @map("updated_at") @db.Timestamptz

  products Product[]

  @@index([isActive, position]) // storefront category list
  @@map("categories")
}

model Product {
  id          String   @id @default(uuid()) @db.Uuid
  name        String
  slug        String   @unique
  description String
  categoryId  String   @map("category_id") @db.Uuid // was: category Category (enum)
  priceCents  Int      @map("price_cents")
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at") @db.Timestamptz
  updatedAt   DateTime @updatedAt @map("updated_at") @db.Timestamptz

  category Category         @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  variants ProductVariant[]
  media    ProductMedia[]   // was: images ProductImage[]

  @@index([isActive, createdAt])
  @@index([categoryId, isActive]) // was: [category, isActive]
  @@map("products")
}

// Replaces ProductImage. The table is renamed, not recreated, so existing rows survive.
model ProductMedia {
  id         String    @id @default(uuid()) @db.Uuid
  productId  String    @map("product_id") @db.Uuid
  type       MediaType @default(IMAGE)
  publicId   String?   @unique @map("public_id") // Cloudinary public ID; NULL only for the old local seed images
  version    Int? // Cloudinary version, used in delivery URLs so edits bust the CDN cache
  url        String // Cloudinary secure_url, or a local /images/... path for seed rows
  alt        String // describes the piece; for a video, what it shows
  position   Int       @default(0) // 0 = the product card image; must be an IMAGE
  width      Int?
  height     Int?
  durationMs Int?      @map("duration_ms") // videos only
  bytes      Int? // from Cloudinary's Admin API, not the browser
  format     String? // jpg, webp, mp4…
  createdAt  DateTime  @default(now()) @map("created_at") @db.Timestamptz
  updatedAt  DateTime  @updatedAt @map("updated_at") @db.Timestamptz

  product Product @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@unique([productId, position]) // also serves as the index on product_id
  @@map("product_media")
}
```

Why these choices:

- **`publicId` is the key to the file.** It's needed to delete the file and to build resized URLs.
  It's unique, so one file can't be attached twice.
- **`url` is kept** so the existing local seed images keep working with no Cloudinary record.
- **Category deletion is `Restrict`.** A category that still has products can't be deleted. Admins
  hide it (`isActive = false`) or move its products first. This follows the "archive, don't
  delete" rule in [admin.md](admin.md).
- **`onDelete: Cascade` on media** removes the rows when a product is deleted. Products are archived,
  not deleted, so this rarely happens. If it does, the files left in Cloudinary are cleaned up as in
  4.5.
- Deleting a category's cover image, or a product's media, is done by the service. The database
  can't call Cloudinary.

### 6.2 Hand-written constraints

Add these to the migration by hand ([database.md](database.md), "Constraints Prisma can't express"):

```sql
-- The card image (position 0) must be a photo, not a video.
ALTER TABLE product_media ADD CONSTRAINT product_media_card_is_image
  CHECK (position <> 0 OR type = 'IMAGE');
-- Every video lives in Cloudinary; only legacy seed images may lack a public ID.
ALTER TABLE product_media ADD CONSTRAINT product_media_video_has_public_id
  CHECK (type = 'IMAGE' OR public_id IS NOT NULL);
ALTER TABLE product_media ADD CONSTRAINT product_media_position_non_negative
  CHECK (position >= 0);
ALTER TABLE product_media ADD CONSTRAINT product_media_positive_numbers
  CHECK ((width IS NULL OR width > 0) AND (height IS NULL OR height > 0)
     AND (duration_ms IS NULL OR duration_ms > 0) AND (bytes IS NULL OR bytes > 0));
ALTER TABLE categories ADD CONSTRAINT categories_slug_format
  CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
```

---

## 7. The migration

This migration **changes existing data**. Products already have a category and images, so Prisma's
auto-generated SQL is wrong and would lose data:

- For the category, Prisma would **drop** the `category` column and add a required `category_id`.
  That fails on a table with rows, and the old values would be gone.
- For the media table, Prisma would **drop** `product_images` and **create** `product_media`,
  deleting every image row.

So the SQL is generated with `--create-only`, edited by hand, and only then applied. See
[prisma-guide.md](prisma-guide.md) for the workflow.

### 7.1 Steps

1. **Back up the dev database** in pgAdmin (right-click the database → Backup), or be ready to
   re-seed.
2. Edit `server/prisma/schema.prisma` to match section 6.1. Run
   `npx prisma format -w @ecommerce/server`, or run `npx prisma format` from `server/`.
3. Generate the SQL without applying it:
   ```bash
   cd server
   npx prisma migrate dev --create-only --name cloudinary_media_and_categories
   ```
4. Open `server/prisma/migrations/<timestamp>_cloudinary_media_and_categories/migration.sql`.
   **Replace** Prisma's drop/create statements with the SQL in 7.2.
5. Apply it: `npx prisma migrate dev`. Prisma applies the edited file and regenerates the client.
6. Update `prisma/seed.ts` so it creates categories, then products with `categoryId`, then
   `ProductMedia` rows. Run `npx prisma db seed` and check that the catalog still shows every
   product.
7. Do the same on the **test database** (`server/.env.test`) before running E2E tests
   ([testing-guide.md](testing-guide.md)).
8. In production, the same file runs with `npx prisma migrate deploy`. Never run `migrate dev` or
   `db push` against production.

### 7.2 The hand-written SQL (outline)

The order matters: create first, copy the data, and drop the old column and type last.

```sql
-- 1. Categories table, filled from the old enum values (they're stored as slugs).
CREATE TABLE "categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "position" INTEGER NOT NULL DEFAULT 0,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "image_public_id" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "categories_slug_key" ON "categories"("slug");
CREATE INDEX "categories_is_active_position_idx" ON "categories"("is_active", "position");

INSERT INTO "categories" ("slug", "name", "position", "updated_at") VALUES
  ('rings', 'Rings', 0, now()),
  ('earrings', 'Earrings', 1, now()),
  ('necklaces', 'Necklaces', 2, now()),
  ('bracelets', 'Bracelets', 3, now()),
  ('bangles', 'Bangles', 4, now()),
  ('belly-chains', 'Belly chains', 5, now()),
  ('anklets', 'Anklets', 6, now()),
  ('combos', 'Combos', 7, now());

-- 2. Point every product at its category row, then drop the enum column.
ALTER TABLE "products" ADD COLUMN "category_id" UUID;
UPDATE "products" p SET "category_id" = c."id"
  FROM "categories" c WHERE c."slug" = p."category"::text;
ALTER TABLE "products" ALTER COLUMN "category_id" SET NOT NULL;
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_fkey"
  FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
DROP INDEX "products_category_is_active_idx";
CREATE INDEX "products_category_id_is_active_idx" ON "products"("category_id", "is_active");
ALTER TABLE "products" DROP COLUMN "category";
DROP TYPE "Category";

-- 3. Rename product_images to product_media and add the new columns. Rows are kept.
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

-- 4. The CHECK constraints from section 6.2.
```

Before applying, compare the constraint and index names with the ones Prisma actually created in
the `init` migration (`server/prisma/migrations/20261128212520_init/migration.sql`). The names
above follow Prisma's defaults, but a single wrong name makes the migration fail. Running
`npx prisma migrate dev` afterwards should report **no drift**. If it does report drift, the
hand-written SQL and `schema.prisma` disagree: fix the SQL, don't add a second migration on top.

---

## 8. What's built and what's left

**Built**

- The `categories` table and `product_media` (sections 6 and 7).
- Photo upload, alt text, reorder and delete in the admin product editor, through multer and the
  SDK (sections 3 and 4).
- The four `CLOUDINARY_*` env vars, checked at startup (section 2).
- A read-only `GET /api/v1/admin/categories` for the product form's category picker.

**Still to do**

- **Category management:** create, rename, reorder, hide. Then `categorySlugSchema` stops being a
  fixed `z.enum` (it becomes a slug-format string), a public `GET /api/v1/categories` replaces
  the fixed list in `client/src/features/catalog/catalog-content.ts`, and
  `server/src/lib/category.ts` goes away.
- **Videos:** upload (likely signed direct uploads, given the size), `resource_type: 'video'` on
  delete, and a gallery that plays them.
- **Transformed URLs** for cards and the product page (section 5).
- **Cleanup job** for stray files whose delete failed: list `<root>/products/` through the
  Admin API and remove files with no matching `publicId`.

---

## 9. Quick reference

| Question                            | Answer                                                                                         |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| Where's the cloud name?             | Console home page, or Settings → API Keys. Not secret.                                         |
| Where are the key and secret?       | Settings → API Keys. The secret goes only in `server/.env`.                                    |
| How does a photo get to Cloudinary? | Browser → our server (multer, memory) → `uploader.upload_stream`.                              |
| Which folder?                       | `asset_folder: <CLOUDINARY_ROOT_FOLDER>/products/<productId>` (dynamic folders). Not `folder`. |
| What types and size?                | JPG, PNG, WebP, up to 8 MB. No videos yet.                                                     |
| What's saved in the database?       | `publicId`, `version`, `url`, `alt`, `position`, width, height, bytes, format.                 |
| Deleting a photo?                   | Row first, then `uploader.destroy(publicId, { resource_type: 'image', invalidate: true })`.    |
| Test uploads?                       | Set `CLOUDINARY_ROOT_FOLDER=JEWELT_TEST` in `server/.env.test`.                                |
