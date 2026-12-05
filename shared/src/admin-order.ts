import { z } from 'zod';

import { paginated } from './api.js';
import {
  ORDER_PAGE_SIZE_MAX,
  orderDetailSchema,
  orderStatusSchema,
  paymentMethodSchema,
  paymentStatusSchema,
} from './order.js';

export const ADMIN_ORDER_PAGE_SIZE_DEFAULT = 20;

export const adminOrderSortSchema = z.enum(['newest', 'oldest']);
export type AdminOrderSort = z.infer<typeof adminOrderSortSchema>;

/**
 * Query string of `GET /api/v1/admin/orders`. `q` matches an order number exactly, or part of
 * the contact phone or name. The support queue is `?status=PENDING&sort=oldest`.
 */
export const adminOrderListQuerySchema = z.object({
  // A blank filter (`?status=`) counts as not given.
  status: z
    .union([z.literal(''), orderStatusSchema])
    .optional()
    .transform((value) => (value === '' ? undefined : value)),
  paymentStatus: z
    .union([z.literal(''), paymentStatusSchema])
    .optional()
    .transform((value) => (value === '' ? undefined : value)),
  paymentMethod: z
    .union([z.literal(''), paymentMethodSchema])
    .optional()
    .transform((value) => (value === '' ? undefined : value)),
  q: z
    .string()
    .trim()
    .max(100, 'Search for something shorter')
    .optional()
    .transform((value) => (value ? value : undefined)),
  sort: adminOrderSortSchema.default('newest'),
  page: z.coerce.number<string | number>().int().min(1).default(1),
  pageSize: z.coerce
    .number<string | number>()
    .int()
    .min(1)
    .max(ORDER_PAGE_SIZE_MAX)
    .default(ADMIN_ORDER_PAGE_SIZE_DEFAULT),
});
export type AdminOrderListQuery = z.infer<typeof adminOrderListQuerySchema>;
export type AdminOrderListQueryInput = z.input<typeof adminOrderListQuerySchema>;

/** One row of the admin order table. Guests' orders included. */
export const adminOrderSummarySchema = z.object({
  orderNumber: z.number().int(),
  createdAt: z.iso.datetime(),
  contactName: z.string(),
  contactPhone: z.string(),
  /** True when the order was placed without an account. */
  isGuest: z.boolean(),
  itemCount: z.number().int(),
  totalCents: z.number().int(),
  paymentMethod: paymentMethodSchema,
  paymentStatus: paymentStatusSchema,
  status: orderStatusSchema,
});
export type AdminOrderSummary = z.infer<typeof adminOrderSummarySchema>;

export const adminOrderListSchema = paginated(adminOrderSummarySchema);
export type AdminOrderList = z.infer<typeof adminOrderListSchema>;

/**
 * Everything support needs on one order. `allowedStatuses` and `canMarkPaid` are computed on the
 * server from the rules in docs/payments.md, so the client never re-implements them.
 */
export const adminOrderDetailSchema = orderDetailSchema.extend({
  isGuest: z.boolean(),
  /** The account's email when the order was placed signed in; null for guests. */
  accountEmail: z.string().nullable(),
  supportNote: z.string().nullable(),
  allowedStatuses: z.array(orderStatusSchema),
  canMarkPaid: z.boolean(),
});
export type AdminOrderDetail = z.infer<typeof adminOrderDetailSchema>;

export const SUPPORT_NOTE_MAX = 2000;

/**
 * Body of `PATCH /api/v1/admin/orders/:orderNumber`. The status must be an allowed transition;
 * `paymentStatus: 'PAID'` only on a delivered COD order. A blank note clears it.
 */
export const adminOrderUpdateBodySchema = z
  .object({
    status: orderStatusSchema.optional(),
    paymentStatus: z.literal('PAID', { error: 'Payment can only be marked paid' }).optional(),
    supportNote: z
      .string()
      .trim()
      .max(SUPPORT_NOTE_MAX, `Keep the note under ${SUPPORT_NOTE_MAX} characters`)
      .nullable()
      .optional()
      .transform((value) => (value === '' ? null : value)),
  })
  .refine(
    (body) =>
      body.status !== undefined ||
      body.paymentStatus !== undefined ||
      body.supportNote !== undefined,
    { error: 'Nothing to update' },
  );
export type AdminOrderUpdateBody = z.infer<typeof adminOrderUpdateBodySchema>;
export type AdminOrderUpdateInput = z.input<typeof adminOrderUpdateBodySchema>;
