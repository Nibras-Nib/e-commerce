import type { ProductDetail, ProductList, ProductListQuery } from '@ecommerce/shared';

import { apiFetch } from '@/lib/api-client';

/** Builds the query string, leaving out values that equal the server defaults. */
export function toProductListSearch(query: Partial<ProductListQuery>): URLSearchParams {
  const params = new URLSearchParams();
  if (query.category) params.set('category', query.category);
  if (query.sort && query.sort !== 'newest') params.set('sort', query.sort);
  if (query.page && query.page > 1) params.set('page', String(query.page));
  if (query.pageSize) params.set('pageSize', String(query.pageSize));
  return params;
}

export async function getProducts(
  query: Partial<ProductListQuery>,
  signal?: AbortSignal,
): Promise<ProductList> {
  const search = toProductListSearch(query).toString();
  return apiFetch<ProductList>(`/products${search ? `?${search}` : ''}`, { signal });
}

export async function getProduct(slug: string, signal?: AbortSignal): Promise<ProductDetail> {
  return apiFetch<ProductDetail>(`/products/${encodeURIComponent(slug)}`, { signal });
}
