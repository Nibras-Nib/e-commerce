import type {
  AdminOrderDetail,
  AdminOrderList,
  AdminOrderListQueryInput,
  AdminOrderUpdateInput,
} from '@ecommerce/shared';

import { adminFetch, toSearch } from '@/lib/admin-fetch';

export async function getAdminOrders(
  query: AdminOrderListQueryInput,
  signal?: AbortSignal,
): Promise<AdminOrderList> {
  const search = toSearch({
    status: query.status,
    paymentStatus: query.paymentStatus,
    paymentMethod: query.paymentMethod,
    q: query.q,
    sort: query.sort === 'newest' ? undefined : query.sort,
    page: query.page === undefined || Number(query.page) <= 1 ? undefined : query.page,
  });
  return adminFetch<AdminOrderList>(`/orders${search}`, { signal });
}

export async function getAdminOrder(
  orderNumber: number,
  signal?: AbortSignal,
): Promise<AdminOrderDetail> {
  return adminFetch<AdminOrderDetail>(`/orders/${orderNumber}`, { signal });
}

export async function updateAdminOrder(
  orderNumber: number,
  body: AdminOrderUpdateInput,
): Promise<AdminOrderDetail> {
  return adminFetch<AdminOrderDetail>(`/orders/${orderNumber}`, { method: 'PATCH', body });
}
