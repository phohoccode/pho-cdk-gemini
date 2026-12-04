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

  async function submitTaskWithRetry(cardKey, taskPayload) {
    const idempotencyKey = crypto.randomUUID();

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const { res: upRes, data } = await request('/tasks', {
          method: 'POST',
          cardKey,
          headers: { 'Idempotency-Key': idempotencyKey },
          body: taskPayload,
        });

        if (upRes.status === 202 || data?.error_code === 'submission_outcome_unknown') {
          if (attempt < 2) {
            await sleep(attempt === 0 ? 1200 : 2000);
            continue;
          }
          return {
            ok: false,
            rateLimited: false,
            error_code: 'submission_outcome_unknown',
            reason: translateG3mMessageVi(
              'submission_outcome_unknown',
              data?.message
            ),
          };
        }

        if (upRes.status === 429) {
          const retryAfter = extractRetryAfterSeconds(upRes, data);
          return {
            ok: false,
            rateLimited: true,
            error_code: 'rate_limited',
            reason: retryAfter
              ? `Vượt quá giới hạn tốc độ. Vui lòng thử lại sau ${retryAfter} giây.`
              : translateG3mMessageVi('rate_limited', data?.message),
          };
        }

        if (upRes.ok && data?.success && data?.task) {
          return {
            ok: true,
            task: data.task,
            duplicate: Boolean(data.duplicate),
          };
        }

        return {
          ok: false,
          rateLimited: false,
          error_code: data?.error_code || 'submit_failed',
          reason: translateG3mMessageVi(
            data?.error_code,
            data?.message || `Yêu cầu thất bại (${upRes.status})`
          ),
        };
      } catch (err) {
        return {
          ok: false,
          rateLimited: false,
          error_code: 'upstream_unavailable',
          reason:
            err instanceof Error
              ? `Lỗi kết nối hệ thống nguồn: ${err.message}`
              : 'Hệ thống nguồn tạm thời không khả dụng.',
        };
      }
    }

    return {
      ok: false,
      rateLimited: false,
      error_code: 'unknown_error',
      reason: 'Gửi tài khoản thất bại.',
    };
  }

  return {
    request,
    getCachedDetail,
    fetchTaskDetailCached,
    submitTaskWithRetry,
  };
}
