import type { OrderList } from '@ecommerce/shared';
import { useCallback, useEffect, useState } from 'react';

import { ApiRequestError } from '@/lib/api-client';

import { getMyOrders } from './orders-api';

export type MyOrdersState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'success'; list: OrderList };

type Settled =
  | { key: string; kind: 'success'; list: OrderList }
  | { key: string; kind: 'error'; message: string };

/** One page of the signed-in customer's orders. Changing page aborts the request in flight. */
export function useMyOrders(page: number): MyOrdersState {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled | null>(null);
  const key = `${page}|${attempt}`;

  useEffect(() => {
    const controller = new AbortController();

    async function load(): Promise<void> {
      try {
        const list = await getMyOrders({ page }, controller.signal);
        setSettled({ key, kind: 'success', list });
      } catch (error) {
        if (controller.signal.aborted) return;
        const message =
          error instanceof ApiRequestError
            ? error.message
            : 'We could not load your orders. Check your connection and try again.';
        setSettled({ key, kind: 'error', message });
      }
    }

    void load();
    return () => controller.abort();
  }, [key, page]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  if (!settled || settled.key !== key) return { status: 'loading' };
  if (settled.kind === 'error') return { status: 'error', message: settled.message, retry };
  return { status: 'success', list: settled.list };
}
