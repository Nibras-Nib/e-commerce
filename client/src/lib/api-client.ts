import type { ApiResponse, ErrorCode, FieldIssue } from '@ecommerce/shared';

const API_BASE = '/api/v1';

/** A failed API call, carrying the envelope's code, message and field details. */
export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details: FieldIssue[];

  constructor(message: string, status: number, code: ErrorCode, details: FieldIssue[] = []) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function isApiResponse(value: unknown): value is ApiResponse<unknown> {
  return typeof value === 'object' && value !== null && 'success' in value;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Cancels the request, e.g. when a newer one replaces it. */
  signal?: AbortSignal;
};

/** Calls the API with the auth cookie and unwraps the `{ success, data | error }` envelope. */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    signal: options.signal,
    headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON response (proxy error, server down): handled below as a generic failure.
  }

  if (!isApiResponse(payload)) {
    throw new ApiRequestError(
      'We could not reach the store. Check your connection and try again.',
      response.status,
      'INTERNAL_ERROR',
    );
  }
  if (!payload.success) {
    const { message, code, details } = payload.error;
    throw new ApiRequestError(message, response.status, code, details ?? []);
  }
  // The server and client share the response types from @ecommerce/shared.
  return payload.data as T;
}
