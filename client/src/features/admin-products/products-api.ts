import type {
  AdminCategoryOption,
  AdminProductCreateInput,
  AdminProductDetail,
  AdminProductList,
  AdminProductListQueryInput,
  AdminProductUpdateInput,
  AdminVariantCreateInput,
  AdminVariantUpdateInput,
} from '@ecommerce/shared';

import { adminFetch, toSearch } from '@/lib/admin-fetch';

export async function getCategoryOptions(signal?: AbortSignal): Promise<AdminCategoryOption[]> {
  return adminFetch<AdminCategoryOption[]>('/categories', { signal });
}

export async function getAdminProducts(
  query: AdminProductListQueryInput,
  signal?: AbortSignal,
): Promise<AdminProductList> {
  const search = toSearch({
    q: query.q,
    categoryId: query.categoryId,
    state: query.state === 'all' ? undefined : query.state,
    page: query.page === undefined || Number(query.page) <= 1 ? undefined : query.page,
  });
  return adminFetch<AdminProductList>(`/products${search}`, { signal });
}

export async function getAdminProduct(
  id: string,
  signal?: AbortSignal,
): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>(`/products/${id}`, { signal });
}

export async function createProduct(body: AdminProductCreateInput): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>('/products', { method: 'POST', body });
}

export async function updateProduct(
  id: string,
  body: AdminProductUpdateInput,
): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>(`/products/${id}`, { method: 'PATCH', body });
}

/** Archives the product (the API never deletes products). */
export async function archiveProduct(id: string): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>(`/products/${id}`, { method: 'DELETE' });
}

export async function addVariant(
  productId: string,
  body: AdminVariantCreateInput,
): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>(`/products/${productId}/variants`, {
    method: 'POST',
    body,
  });
}

export async function updateVariant(
  productId: string,
  variantId: string,
  body: AdminVariantUpdateInput,
): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>(`/products/${productId}/variants/${variantId}`, {
    method: 'PATCH',
    body,
  });
}

export async function removeVariant(
  productId: string,
  variantId: string,
): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>(`/products/${productId}/variants/${variantId}`, {
    method: 'DELETE',
  });
}

export async function uploadPhoto(
  productId: string,
  file: File,
  alt: string,
): Promise<AdminProductDetail> {
  const form = new FormData();
  form.append('alt', alt);
  form.append('file', file);
  return adminFetch<AdminProductDetail>(`/products/${productId}/media`, {
    method: 'POST',
    body: form,
  });
}

export async function updatePhotoAlt(
  productId: string,
  mediaId: string,
  alt: string,
): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>(`/products/${productId}/media/${mediaId}`, {
    method: 'PATCH',
    body: { alt },
  });
}

export async function reorderPhotos(
  productId: string,
  mediaIds: string[],
): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>(`/products/${productId}/media/order`, {
    method: 'PUT',
    body: { mediaIds },
  });
}

export async function deletePhoto(productId: string, mediaId: string): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>(`/products/${productId}/media/${mediaId}`, {
    method: 'DELETE',
  });
}
