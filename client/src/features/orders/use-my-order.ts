import type { OrderDetail } from '@ecommerce/shared';
import { useCallback, useEffect, useState } from 'react';

import { ApiRequestError } from '@/lib/api-client';

import { getMyOrder } from './orders-api';

export type MyOrderState =
  | { status: 'loading' }
  | { status: 'not-found' }
  | { status: 'error'; message: string; retry: () => void }
  | { status: 'success'; order: OrderDetail };

type Settled =
  | { key: string; kind: 'success'; order: OrderDetail }
  | { key: string; kind: 'not-found' }
  | { key: string; kind: 'error'; message: string };

/**
 * One of the customer's orders by number. A malformed number never reaches the API, and a
 * 404 (missing, or someone else's order) and a 400 both show "not found".
 */
export function useMyOrder(orderNumber: number | null): MyOrderState {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled | null>(null);
  const key = `${orderNumber ?? 'invalid'}|${attempt}`;

  useEffect(() => {
    if (orderNumber === null) return;
    const controller = new AbortController();

    async function load(number: number): Promise<void> {
      try {
        const order = await getMyOrder(number, controller.signal);
        setSettled({ key, kind: 'success', order });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof ApiRequestError && (error.status === 404 || error.status === 400)) {
          setSettled({ key, kind: 'not-found' });
          return;
        }
        const message =
          error instanceof ApiRequestError
            ? error.message
            : 'We could not load this order. Check your connection and try again.';
        setSettled({ key, kind: 'error', message });
      }
    }

    void load(orderNumber);
    return () => controller.abort();
  }, [key, orderNumber]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  if (orderNumber === null) return { status: 'not-found' };
  if (!settled || settled.key !== key) return { status: 'loading' };
  if (settled.kind === 'not-found') return { status: 'not-found' };
  if (settled.kind === 'error') return { status: 'error', message: settled.message, retry };
  return { status: 'success', order: settled.order };
}
