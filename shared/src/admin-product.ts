import { z } from 'zod';

import { paginated } from './api.js';
import { PRODUCT_PAGE_SIZE_MAX } from './catalog.js';

export const ADMIN_PRODUCT_PAGE_SIZE_DEFAULT = 20;

/** Lowercase letters, digits and single hyphens: `gold-ring-07`. Same rule as category slugs. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Most a single size can hold in stock: guards against a typo like 1000000. */
export const MAX_STOCK = 100_000;

/** Photo uploads: types multer and Cloudinary accept, and the size limit checked on both sides. */
export const MEDIA_MAX_BYTES = 8 * 1024 * 1024;
export const MEDIA_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

const slugSchema = z
  .string({ error: 'Enter a slug' })
  .trim()
  .toLowerCase()
  .min(1, 'Enter a slug')
  .max(120, 'Use a shorter slug')
  .regex(SLUG_PATTERN, 'Use lowercase letters, numbers and single hyphens');

const priceCentsSchema = z
  .number({ error: 'Enter a price' })
  .int('Enter the price in whole paisa')
  .positive('The price must be more than 0')
  .max(100_000_000, 'That price is too high');

const stockSchema = z
  .number({ error: 'Enter the stock' })
  .int('Enter a whole number')
  .min(0, 'Stock can’t be negative')
  .max(MAX_STOCK, `Stock can be at most ${MAX_STOCK}`);

const sizeSchema = z
  .string({ error: 'Enter a size' })
  .trim()
  .min(1, 'Enter a size')
  .max(40, 'Use a shorter size');

const skuSchema = z
  .string({ error: 'Enter a SKU' })
  .trim()
  .toUpperCase()
  .min(1, 'Enter a SKU')
  .max(64, 'Use a shorter SKU')
  .regex(/^[A-Z0-9-]+$/, 'Use letters, numbers and hyphens');

/** Optional per-size price. `null` removes it, so the product's base price applies. */
const priceOverrideSchema = priceCentsSchema.nullable().optional();

// ─── Route params ────────────────────────────────────────────────────────────

export const adminProductParamsSchema = z.object({ id: z.uuid('Invalid product id') });
export type AdminProductParams = z.infer<typeof adminProductParamsSchema>;

export const adminVariantParamsSchema = adminProductParamsSchema.extend({
  variantId: z.uuid('Invalid size id'),
});
export type AdminVariantParams = z.infer<typeof adminVariantParamsSchema>;

export const adminMediaParamsSchema = adminProductParamsSchema.extend({
  mediaId: z.uuid('Invalid photo id'),
});
export type AdminMediaParams = z.infer<typeof adminMediaParamsSchema>;

// ─── Categories (read-only here) ─────────────────────────────────────────────

export const adminCategoryOptionSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  isActive: z.boolean(),
});
export type AdminCategoryOption = z.infer<typeof adminCategoryOptionSchema>;

// ─── Product list ────────────────────────────────────────────────────────────

export const adminProductStateSchema = z.enum(['all', 'active', 'archived']);
export type AdminProductState = z.infer<typeof adminProductStateSchema>;

export const adminProductListQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => (value ? value : undefined)),
  // A blank value (`?categoryId=`) counts as not given.
  categoryId: z
    .union([z.literal(''), z.uuid('Invalid category')])
    .optional()
    .transform((value) => (value === '' ? undefined : value)),
  state: adminProductStateSchema.default('all'),
  page: z.coerce.number<string | number>().int().min(1).default(1),
  pageSize: z.coerce
    .number<string | number>()
    .int()
    .min(1)
    .max(PRODUCT_PAGE_SIZE_MAX)
    .default(ADMIN_PRODUCT_PAGE_SIZE_DEFAULT),
});
export type AdminProductListQuery = z.infer<typeof adminProductListQuerySchema>;
export type AdminProductListQueryInput = z.input<typeof adminProductListQuerySchema>;

const adminCategoryRefSchema = adminCategoryOptionSchema.pick({ id: true, slug: true, name: true });

export const adminProductSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  category: adminCategoryRefSchema,
  priceCents: z.number().int(),
  isActive: z.boolean(),
  /** The card photo, or null when the product has none yet. */
  imageUrl: z.string().nullable(),
  sizeCount: z.number().int(),
  /** Exact stock across all sizes: admins see real numbers. */
  totalStock: z.number().int(),
  updatedAt: z.iso.datetime(),
});
export type AdminProductSummary = z.infer<typeof adminProductSummarySchema>;

export const adminProductListSchema = paginated(adminProductSummarySchema);
export type AdminProductList = z.infer<typeof adminProductListSchema>;

// ─── Product detail ──────────────────────────────────────────────────────────

export const adminVariantSchema = z.object({
  id: z.uuid(),
  size: z.string(),
  sku: z.string(),
  stock: z.number().int(),
  priceOverrideCents: z.number().int().nullable(),
});
export type AdminVariant = z.infer<typeof adminVariantSchema>;

export const mediaTypeSchema = z.enum(['IMAGE', 'VIDEO']);
export type MediaType = z.infer<typeof mediaTypeSchema>;

export const adminMediaSchema = z.object({
  id: z.uuid(),
  type: mediaTypeSchema,
  url: z.string(),
  alt: z.string(),
  /** 0 is the card photo. */
  position: z.number().int(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  /** False for the old local seed photos, which aren't in Cloudinary. */
  inCloudinary: z.boolean(),
});
export type AdminMedia = z.infer<typeof adminMediaSchema>;

export const adminProductDetailSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  category: adminCategoryRefSchema,
  priceCents: z.number().int(),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  variants: z.array(adminVariantSchema),
  media: z.array(adminMediaSchema),
});
export type AdminProductDetail = z.infer<typeof adminProductDetailSchema>;

// ─── Product bodies ──────────────────────────────────────────────────────────

export const adminVariantCreateBodySchema = z.object({
  size: sizeSchema,
  sku: skuSchema,
  stock: stockSchema,
  priceOverrideCents: priceOverrideSchema,
});
export type AdminVariantCreateBody = z.infer<typeof adminVariantCreateBodySchema>;
export type AdminVariantCreateInput = z.input<typeof adminVariantCreateBodySchema>;

const productFields = {
  name: z
    .string({ error: 'Enter a name' })
    .trim()
    .min(1, 'Enter a name')
    .max(120, 'Use a shorter name'),
  slug: slugSchema,
  description: z
    .string({ error: 'Enter a description' })
    .trim()
    .min(1, 'Enter a description')
    .max(5000, 'Keep the description under 5000 characters'),
  categoryId: z.uuid('Choose a category'),
  priceCents: priceCentsSchema,
};

/** `POST /api/v1/admin/products`: a product with at least one size. Hidden until made visible. */
export const adminProductCreateBodySchema = z.object({
  ...productFields,
  isActive: z.boolean().default(false),
  variants: z
    .array(adminVariantCreateBodySchema)
    .min(1, 'Add at least one size')
    .max(30, 'Add at most 30 sizes')
    .superRefine((variants, ctx) => {
      const seenSizes = new Set<string>();
      const seenSkus = new Set<string>();
      variants.forEach((variant, index) => {
        const size = variant.size.toLowerCase();
        if (seenSizes.has(size)) {
          ctx.addIssue({
            code: 'custom',
            path: [index, 'size'],
            message: 'This size is listed twice',
          });
        }
        if (seenSkus.has(variant.sku)) {
          ctx.addIssue({
            code: 'custom',
            path: [index, 'sku'],
            message: 'This SKU is listed twice',
          });
        }
        seenSizes.add(size);
        seenSkus.add(variant.sku);
      });
    }),
});
export type AdminProductCreateBody = z.infer<typeof adminProductCreateBodySchema>;
export type AdminProductCreateInput = z.input<typeof adminProductCreateBodySchema>;

/** `PATCH /api/v1/admin/products/:id`. Sizes have their own endpoints. */
export const adminProductUpdateBodySchema = z
  .object({ ...productFields, isActive: z.boolean() })
  .partial()
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    error: 'Nothing to update',
  });
export type AdminProductUpdateBody = z.infer<typeof adminProductUpdateBodySchema>;
export type AdminProductUpdateInput = z.input<typeof adminProductUpdateBodySchema>;

/**
 * `PATCH /api/v1/admin/products/:id/variants/:variantId`. A stock change sends the value the
 * admin started from as `expectedStock`; if a sale changed it meanwhile, the server says 409.
 */
export const adminVariantUpdateBodySchema = z
  .object({
    size: sizeSchema.optional(),
    sku: skuSchema.optional(),
    priceOverrideCents: priceOverrideSchema,
    stock: stockSchema.optional(),
    expectedStock: z.number().int().min(0).optional(),
  })
  .refine((body) => body.stock === undefined || body.expectedStock !== undefined, {
    path: ['expectedStock'],
    error: 'Send the stock you started from',
  })
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    error: 'Nothing to update',
  });
export type AdminVariantUpdateBody = z.infer<typeof adminVariantUpdateBodySchema>;
export type AdminVariantUpdateInput = z.input<typeof adminVariantUpdateBodySchema>;

// ─── Media bodies ────────────────────────────────────────────────────────────

const altSchema = z
  .string({ error: 'Describe the photo' })
  .trim()
  .min(1, 'Describe the photo')
  .max(200, 'Keep the description under 200 characters');

/** The text field sent with an upload, and the body of the alt-text update. */
export const mediaAltBodySchema = z.object({ alt: altSchema });
export type MediaAltBody = z.infer<typeof mediaAltBodySchema>;

/** `PUT /api/v1/admin/products/:id/media/order`: every photo of the product, in the new order. */
export const mediaOrderBodySchema = z.object({
  mediaIds: z
    .array(z.uuid('Invalid photo id'))
    .min(1, 'Send at least one photo')
    .refine((ids) => new Set(ids).size === ids.length, { error: 'A photo is listed twice' }),
});
export type MediaOrderBody = z.infer<typeof mediaOrderBodySchema>;
