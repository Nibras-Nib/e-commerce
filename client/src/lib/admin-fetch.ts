import { ApiRequestError, apiFetch } from './api-client';

/** Fired when an admin call comes back 401 or 403; the admin layout leaves the area on it. */
export const ADMIN_ACCESS_LOST = 'admin:access-lost';

type AdminRequestOptions = Parameters<typeof apiFetch>[1];

/**
 * `apiFetch` for `/api/v1/admin/*`. If the session ended or the admin role was removed mid-session
 * (docs/admin.md), it announces it so the admin layout can leave, then rethrows as usual.
 */
export async function adminFetch<T>(path: string, options?: AdminRequestOptions): Promise<T> {
  try {
    return await apiFetch<T>(`/admin${path}`, options);
  } catch (error) {
    if (error instanceof ApiRequestError && (error.status === 401 || error.status === 403)) {
      window.dispatchEvent(new Event(ADMIN_ACCESS_LOST));
    }
    throw error;
  }
}

/** Builds a query string, skipping empty values and defaults the server fills in. */
export function toSearch(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue;
    search.set(name, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}
