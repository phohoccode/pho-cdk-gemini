import crypto from 'node:crypto';
import { TERMINAL_STATUSES } from './mapper.js';
import { translateG3mMessageVi } from './messages.js';

const MAX_CACHE_ENTRIES = 1000;

export function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function extractRetryAfterSeconds(res, data) {
  const fromBody = Number(data?.retry_after);
  if (Number.isFinite(fromBody) && fromBody > 0) return fromBody;
  const fromHeader = Number(res?.headers?.get('retry-after'));
  if (Number.isFinite(fromHeader) && fromHeader > 0) return fromHeader;
  return null;
}

export function formatUpstreamErrorDetail(err) {
  if (!(err instanceof Error)) return 'Connection failed';
  const cause = err.cause && typeof err.cause === 'object' ? err.cause : null;
  const causeParts = [
    cause?.code ? String(cause.code) : '',
    cause?.hostname ? String(cause.hostname) : '',
    !cause?.code && cause?.message ? String(cause.message) : '',
  ].filter(Boolean);
  return causeParts.length > 0
    ? `${err.message} (${causeParts.join(' ')})`
    : err.message;
}

export function createG3mClient(g3mBaseUrl) {
  const baseUrl = g3mBaseUrl.replace(/\/+$/, '');
  const taskDetailCache = new Map();

  function getCacheKey(cardKey, taskId) {
    return `${cardKey.toUpperCase()}:${String(taskId)}`;
  }

  function getCachedDetail(cardKey, taskId) {
    return taskDetailCache.get(getCacheKey(cardKey, taskId)) || null;
  }

  function setCachedDetail(cardKey, taskId, value) {
    const key = getCacheKey(cardKey, taskId);
    if (taskDetailCache.size >= MAX_CACHE_ENTRIES && !taskDetailCache.has(key)) {
      const oldestKey = taskDetailCache.keys().next().value;
      if (oldestKey) taskDetailCache.delete(oldestKey);
    }
    taskDetailCache.set(key, value);
  }

  async function request(path, { method = 'GET', cardKey, headers = {}, body, signal } = {}) {
    const reqHeaders = {
      Accept: 'application/json',
      ...headers,
    };
    if (cardKey) {
      reqHeaders.Authorization = `Bearer ${cardKey}`;
    }
    let serializedBody;
    if (body !== undefined) {
      reqHeaders['Content-Type'] = 'application/json';
      serializedBody = JSON.stringify(body);
    }

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: reqHeaders,
      body: serializedBody,
      signal,
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  }

  async function fetchTaskDetailCached(cardKey, taskId, signal) {
    const cached = getCachedDetail(cardKey, taskId);
    if (cached) return cached;

    try {
      const { res, data } = await request(`/tasks/${encodeURIComponent(taskId)}`, {
        cardKey,
        signal,
      });
      if (res.ok && data?.task) {
        const entry = {
          result_url: String(data.task.result_url || ''),
          result: String(data.task.result || ''),
          offer_code: String(data.task.offer_code || ''),
          message: String(data.task.message || ''),
          error_code: String(data.task.error_code || ''),
        };
        if (TERMINAL_STATUSES.has(String(data.task.status || '').toLowerCase())) {
          setCachedDetail(cardKey, taskId, entry);
        }
        return entry;
      }
    } catch {
      // ignore transient single-task detail failure
    }
    return null;
  }

  async function submitIdempotent(path, { cardKey, body }) {
    const idempotencyKey = crypto.randomUUID();

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const { res: upRes, data } = await request(path, {
          method: 'POST',
          cardKey,
          headers: { 'Idempotency-Key': idempotencyKey },
          body,
        });

        const isUnknownOutcome =
          upRes.status === 202 || data?.error_code === 'submission_outcome_unknown';
        const isTransient5xx = upRes.status >= 500 && upRes.status !== 503;

        if (isUnknownOutcome || isTransient5xx) {
          if (attempt < 2) {
            await sleep(attempt === 0 ? 1200 : 2000);
            continue;
          }
          const code = isUnknownOutcome
            ? 'submission_outcome_unknown'
            : data?.error_code || 'upstream_unavailable';
          return {
            ok: false,
            status: upRes.status,
            rateLimited: false,
            error_code: code,
            reason: translateG3mMessageVi(
              code,
              data?.message || `Yêu cầu thất bại (${upRes.status})`
            ),
          };
        }

        if (upRes.status === 429) {
          const retryAfter = extractRetryAfterSeconds(upRes, data);
          return {
            ok: false,
            status: 429,
            rateLimited: true,
            retryAfter,
            error_code: 'rate_limited',
            reason: retryAfter
              ? `Vượt quá giới hạn tốc độ. Vui lòng thử lại sau ${retryAfter} giây.`
              : translateG3mMessageVi('rate_limited', data?.message),
          };
        }

        if (upRes.ok && data?.success) {
          return {
            ok: true,
            status: upRes.status,
            data,
          };
        }

        const errorCode =
          data?.error_code ||
          (upRes.status === 503 ? 'maintenance' : 'submit_failed');
        return {
          ok: false,
          status: upRes.status,
          rateLimited: false,
          error_code: errorCode,
          reason: translateG3mMessageVi(
            errorCode,
            data?.reason || data?.message || `Yêu cầu thất bại (${upRes.status})`
          ),
          data,
        };
      } catch (err) {
        if (attempt < 2) {
          await sleep(attempt === 0 ? 1200 : 2000);
          continue;
        }
        console.error('[G3M upstream error]', path, err?.cause || err);
        return {
          ok: false,
          status: 502,
          rateLimited: false,
          error_code: 'upstream_unavailable',
          reason: `Lỗi kết nối hệ thống nguồn: ${formatUpstreamErrorDetail(err)}`,
        };
      }
    }

    return {
      ok: false,
      status: 502,
      rateLimited: false,
      error_code: 'unknown_error',
      reason: 'Gửi tài khoản thất bại.',
    };
  }

  async function submitTaskWithRetry(cardKey, taskPayload) {
    const res = await submitIdempotent('/tasks', { cardKey, body: taskPayload });
    if (res.ok && res.data?.task) {
      return {
        ok: true,
        task: res.data.task,
        duplicate: Boolean(res.data.duplicate),
      };
    }
    if (res.ok) {
      return {
        ok: false,
        rateLimited: false,
        error_code: 'submit_failed',
        reason: 'Phản hồi từ hệ thống nguồn không hợp lệ.',
      };
    }
    return res;
  }

  async function submitBatchTasksWithRetry(entries) {
    return submitIdempotent('/batch/tasks', { body: { entries } });
  }

  return {
    request,
    getCachedDetail,
    fetchTaskDetailCached,
    submitTaskWithRetry,
    submitBatchTasksWithRetry,
  };
}
