import type { AdminOrderListQueryInput } from '@ecommerce/shared';

export type OrderView = {
  id: string;
  label: string;
  /** The filters this view sets. Search (`q`) is kept across views. */
  filters: Pick<AdminOrderListQueryInput, 'status' | 'paymentStatus' | 'sort'>;
};

/** Quick views for the jobs support does every day (docs/admin.md). */
export const ORDER_VIEWS: OrderView[] = [
  { id: 'all', label: 'All orders', filters: {} },
  { id: 'awaiting', label: 'Awaiting call', filters: { status: 'PENDING', sort: 'oldest' } },
  { id: 'processing', label: 'Processing', filters: { status: 'PROCESSING' } },
  { id: 'shipped', label: 'Shipped', filters: { status: 'SHIPPED' } },
  {
    id: 'cash-due',
    label: 'Delivered, cash due',
    filters: { status: 'DELIVERED', paymentStatus: 'PENDING' },
  },
  { id: 'cancelled', label: 'Cancelled', filters: { status: 'CANCELLED' } },
];

/** The view matching the current filters, or null for a combination no tab represents. */
export function matchView(query: AdminOrderListQueryInput): OrderView | null {
  return (
    ORDER_VIEWS.find(
      ({ filters }) =>
        (filters.status ?? undefined) === (query.status ?? undefined) &&
        (filters.paymentStatus ?? undefined) === (query.paymentStatus ?? undefined) &&
        (filters.sort ?? 'newest') === (query.sort ?? 'newest'),
    ) ?? null
  );
}
