import type {
  AdminCategoryOption,
  AdminProductDetail,
  AdminProductList,
  AdminProductListQueryInput,
} from '@ecommerce/shared';

import { useResource } from '@/hooks/use-resource';
import type { Resource } from '@/hooks/use-resource';

import { getAdminProduct, getAdminProducts, getCategoryOptions } from './products-api';

export function useAdminProducts(query: AdminProductListQueryInput): Resource<AdminProductList> {
  return useResource(JSON.stringify(query), (signal) => getAdminProducts(query, signal));
}

export function useAdminProduct(id: string): Resource<AdminProductDetail> {
  return useResource(`product:${id}`, (signal) => getAdminProduct(id, signal));
}

export function useCategoryOptions(): Resource<AdminCategoryOption[]> {
  return useResource('categories', (signal) => getCategoryOptions(signal));
}
