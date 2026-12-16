import type { CdkProvider } from '../types/cdk.ts';

export function detectCdkProvider(cardKey: string): CdkProvider {
  return cardKey.trim().toUpperCase().startsWith('G3M-') ? 'g3m' : 'legacy';
}

export function normalizeCardKeyInput(rawKey: string): string {
  const trimmed = rawKey.trim();
  return detectCdkProvider(trimmed) === 'g3m' ? trimmed : trimmed.toUpperCase();
}

export function maskCardKey(key: string): string {
  const clean = key.trim();
  if (clean.length <= 10) return clean;
  return `${clean.slice(0, 6)}..${clean.slice(-4)}`;
}

export class ApiError extends Error {
  errorCode?: string;
  retryAfter?: number;

  constructor(message: string, errorCode?: string, retryAfter?: number) {
    super(message);
    this.name = 'ApiError';
    this.errorCode = errorCode;
    this.retryAfter = retryAfter;
  }
}

function inferErrorCodeFromStatus(status: number): string | undefined {
  if (status === 400) return 'invalid_request';
  if (status === 401) return 'invalid_cdk';
  if (status === 403) return 'disabled_cdk';
  if (status === 404) return 'service_unavailable';
  if (status === 429) return 'rate_limited';
  if (status === 502) return 'upstream_unavailable';
  if (status === 503) return 'maintenance';
  if (status === 504) return 'timeout';
  if (status >= 500) return 'server_error';
  return undefined;
}

export async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers || {}),
      },
      ...options,
    });
  } catch (err) {
    if (
      (err instanceof DOMException && err.name === 'AbortError') ||
      (err instanceof Error && err.name === 'AbortError')
    ) {
      throw err;
    }
    throw new ApiError('network_error', 'network_error');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data.message || data.detail || `Request failed (${res.status})`,
      data.error_code || inferErrorCodeFromStatus(res.status),
      data.retry_after
    );
  }
  return data as T;
}
