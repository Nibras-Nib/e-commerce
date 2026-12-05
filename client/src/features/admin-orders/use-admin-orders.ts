import type { AdminOrderDetail, AdminOrderList, AdminOrderListQueryInput } from '@ecommerce/shared';

import { useResource } from '@/hooks/use-resource';
import type { Resource } from '@/hooks/use-resource';

import { getAdminOrder, getAdminOrders } from './orders-api';

/** A page of all orders for the current filters. */
export function useAdminOrders(query: AdminOrderListQueryInput): Resource<AdminOrderList> {
  const key = JSON.stringify(query);
  return useResource(key, (signal) => getAdminOrders(query, signal));
}

/** One order for the support page. */
export function useAdminOrder(orderNumber: number): Resource<AdminOrderDetail> {
  return useResource(`order:${orderNumber}`, (signal) => getAdminOrder(orderNumber, signal));
}
