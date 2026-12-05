import type { AddCartItemInput, Cart } from '@ecommerce/shared';

import { apiFetch } from '@/lib/api-client';

export async function getCart(signal?: AbortSignal): Promise<Cart> {
  return apiFetch<Cart>('/cart', { signal });
}

export async function addCartItem(input: AddCartItemInput): Promise<Cart> {
  return apiFetch<Cart>('/cart/items', { method: 'POST', body: input });
}

export async function updateCartItem(itemId: string, quantity: number): Promise<Cart> {
  return apiFetch<Cart>(`/cart/items/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    body: { quantity },
  });
}

export async function removeCartItem(itemId: string): Promise<Cart> {
  return apiFetch<Cart>(`/cart/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
}
