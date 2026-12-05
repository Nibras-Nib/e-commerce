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
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Sent as JSON, except FormData (a file upload), which goes as multipart. */
  body?: unknown;
  /** Cancels the request, e.g. when a newer one replaces it. */
  signal?: AbortSignal;
};

function toRequestBody(body: unknown): { body?: BodyInit; headers?: HeadersInit } {
  if (body === undefined) return {};
  // The browser sets the multipart Content-Type, boundary included.
  if (body instanceof FormData) return { body };
  return { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } };
}

/** Calls the API with the auth cookie and unwraps the `{ success, data | error }` envelope. */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    signal: options.signal,
    ...toRequestBody(options.body),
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
