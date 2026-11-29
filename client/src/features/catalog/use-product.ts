import type { ProductDetail } from '@ecommerce/shared';
import { useCallback, useEffect, useState } from 'react';

import { ApiRequestError } from '@/lib/api-client';

import { getProduct } from './products-api';

export type ProductState =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'success'; product: ProductDetail };

type Settled =
  | { key: string; kind: 'success'; product: ProductDetail }
  | { key: string; kind: 'not-found' }
  | { key: string; kind: 'error'; message: string };

/**
 * Fetches one product by slug. Navigating to another product aborts the request in flight,
 * and results are keyed by slug, so an old response never shows on the new page.
 */
export function useProduct(slug: string): ProductState {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled | null>(null);
  const key = `${slug}|${attempt}`;

  useEffect(() => {
    const controller = new AbortController();

    async function load(): Promise<void> {
      try {
        const product = await getProduct(slug, controller.signal);
        setSettled({ key, kind: 'success', product });
      } catch (error) {
        if (controller.signal.aborted) return;
        // A malformed slug (400) can't match a product either: both show "not found".
        if (error instanceof ApiRequestError && (error.status === 404 || error.status === 400)) {
          setSettled({ key, kind: 'not-found' });
          return;
        }
        const message =
          error instanceof ApiRequestError
            ? error.message
            : 'We could not load this piece. Check your connection and try again.';
        setSettled({ key, kind: 'error', message });
      }
    }

    void load();
    return () => controller.abort();
  }, [key, slug]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  if (!settled || settled.key !== key) return { status: 'loading' };
  if (settled.kind === 'not-found') return { status: 'not-found' };
  if (settled.kind === 'error') return { status: 'error', message: settled.message, retry };
  return { status: 'success', product: settled.product };
}
