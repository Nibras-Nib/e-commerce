import type { OrderDetail, OrderList, OrderListQuery } from '@ecommerce/shared';

import { apiFetch } from '@/lib/api-client';

export async function getMyOrders(
  query: Pick<OrderListQuery, 'page'>,
  signal?: AbortSignal,
): Promise<OrderList> {
  const search = query.page > 1 ? `?page=${query.page}` : '';
  return apiFetch<OrderList>(`/orders${search}`, { signal });
}

export async function getMyOrder(orderNumber: number, signal?: AbortSignal): Promise<OrderDetail> {
  return apiFetch<OrderDetail>(`/orders/${orderNumber}`, { signal });
}
