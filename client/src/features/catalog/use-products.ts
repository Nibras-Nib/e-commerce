import type { ProductList, ProductListQuery } from '@ecommerce/shared';
import { useCallback, useEffect, useState } from 'react';

import { ApiRequestError } from '@/lib/api-client';

import { getProducts } from './products-api';

export type ProductsState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'success'; data: ProductList };

type Settled =
  { key: string; ok: true; data: ProductList } | { key: string; ok: false; message: string };

/**
 * Fetches a page of products. A newer query aborts the request in flight, and results are
 * keyed by query, so a slow old response can never overwrite a newer one.
 */
export function useProducts(query: Partial<ProductListQuery>): ProductsState {
  const { category, sort, page, pageSize } = query;
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled | null>(null);
  const key = [category, sort, page, pageSize, attempt].join('|');

  useEffect(() => {
    const controller = new AbortController();

    async function load(): Promise<void> {
      try {
        const data = await getProducts({ category, sort, page, pageSize }, controller.signal);
        setSettled({ key, ok: true, data });
      } catch (error) {
        if (controller.signal.aborted) return;
        const message =
          error instanceof ApiRequestError
            ? error.message
            : 'We could not load the jewelry. Check your connection and try again.';
        setSettled({ key, ok: false, message });
      }
    }

    void load();
    return () => controller.abort();
  }, [key, category, sort, page, pageSize]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  if (!settled || settled.key !== key) return { status: 'loading' };
  if (!settled.ok) return { status: 'error', message: settled.message, retry };
  return { status: 'success', data: settled.data };
}
