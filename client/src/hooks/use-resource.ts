import { useCallback, useEffect, useEffectEvent, useState } from 'react';

import { ApiRequestError } from '@/lib/api-client';

export type ResourceState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: ApiRequestError }
  | { status: 'success'; data: T };

export type Resource<T> = ResourceState<T> & {
  /** Loads again, e.g. after an error or to pick up someone else's change. */
  reload: () => void;
  /** Swaps in fresh data a mutation returned, without another request. */
  replace: (data: T) => void;
};

type Settled<T> =
  | { key: string; kind: 'success'; data: T }
  | { key: string; kind: 'error'; error: ApiRequestError };

function toApiError(error: unknown): ApiRequestError {
  if (error instanceof ApiRequestError) return error;
  return new ApiRequestError(
    'We could not load this. Check your connection and try again.',
    0,
    'INTERNAL_ERROR',
  );
}

/**
 * Loads data for `key` and reloads whenever the key changes. A newer key aborts the older
 * request, so a slow response never overwrites a newer one. `load` may change on every render:
 * only `key` decides when to fetch.
 */
export function useResource<T>(
  key: string,
  load: (signal: AbortSignal) => Promise<T>,
): Resource<T> {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<T> | null>(null);
  const requestKey = `${key}|${attempt}`;

  const runLoad = useEffectEvent(load);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchData(): Promise<void> {
      try {
        const data = await runLoad(controller.signal);
        setSettled({ key: requestKey, kind: 'success', data });
      } catch (error) {
        if (controller.signal.aborted) return;
        setSettled({ key: requestKey, kind: 'error', error: toApiError(error) });
      }
    }

    void fetchData();
    return () => controller.abort();
  }, [requestKey]);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  const replace = useCallback(
    (data: T) => setSettled({ key: requestKey, kind: 'success', data }),
    [requestKey],
  );

  if (!settled || settled.key !== requestKey) {
    // Keep showing the last data while a reload of the same key runs, so tables don't flash.
    if (settled?.kind === 'success' && settled.key.startsWith(`${key}|`)) {
      return { status: 'success', data: settled.data, reload, replace };
    }
    return { status: 'loading', reload, replace };
  }
  if (settled.kind === 'error') return { status: 'error', error: settled.error, reload, replace };
  return { status: 'success', data: settled.data, reload, replace };
}
