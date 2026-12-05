import type { PlacedOrder, PlaceOrderBody } from '@ecommerce/shared';

import { apiFetch } from '@/lib/api-client';

export async function placeOrder(body: PlaceOrderBody): Promise<PlacedOrder> {
  return apiFetch<PlacedOrder>('/orders', { method: 'POST', body });
}
