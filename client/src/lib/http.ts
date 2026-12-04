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

export async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data.detail || data.message || `Request failed (${res.status})`,
      data.error_code,
      data.retry_after
    );
  }
  return data as T;
}
