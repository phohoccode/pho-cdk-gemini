import { Router } from 'express';
import { parseAccountLines } from '../../utils/accountParser.js';
import { extractCardKeyFromRequest, maskCardKey } from '../../utils/cardFormat.js';
import { createG3mClient } from './client.js';
import {
  buildErrorPayload,
  normalizeBalanceResponse,
  normalizeTask,
  TERMINAL_STATUSES,
} from './mapper.js';
import { createG3mStreamHandler } from './stream.js';
import { extractUniqueMergeSources, validateG3mAccount } from './validator.js';

export function createG3mRouter(g3mBaseUrl, options = {}) {
  const client = createG3mClient(g3mBaseUrl);
  const router = Router();

  router.post('/verify-card', async (req, res) => {
    const cardKey = extractCardKeyFromRequest(req);
    if (!cardKey) {
      return res.status(400).json({ valid: false, detail: 'card_key is required.' });
    }

    try {
      const { res: upRes, data } = await client.request('/balance', { cardKey });
      if (!upRes.ok || !data?.success) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to verify G3M CDK.'));
      }
      return res.json(normalizeBalanceResponse(cardKey, data));
    } catch (err) {
      return res.status(502).json({
        success: false,
        valid: false,
        error_code: 'upstream_unavailable',
        detail: `G3M upstream error: ${err instanceof Error ? err.message : 'Connection failed'}`,
      });
    }
  });

  router.get('/queue-activity', async (req, res) => {
    const cardKey = extractCardKeyFromRequest(req);
    if (!cardKey) {
      return res.json({
        success: true,
        provider: 'g3m',
        queue: { queued: 0, subscribing: 0, updated_at: Math.floor(Date.now() / 1000) },
      });
    }

    try {
      const { res: upRes, data } = await client.request('/queue', { cardKey });
      if (!upRes.ok || !data?.success) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to load queue status.'));
      }
      return res.json({
        success: true,
        provider: 'g3m',
        queue: data.queue || { queued: 0, subscribing: 0, updated_at: Math.floor(Date.now() / 1000) },
      });
    } catch (err) {
      return res.status(502).json({
        success: false,
        error_code: 'upstream_unavailable',
        detail: `G3M upstream error: ${err instanceof Error ? err.message : 'Connection failed'}`,
      });
    }
  });

  async function handleSubmitTask(req, res) {
    const cardKey = extractCardKeyFromRequest(req);
    if (!cardKey) {
      return res.status(400).json({ success: false, detail: 'card_key is required.' });
    }

    const { accounts, accounts_text } = req.body || {};
    const parsedAccounts = Array.isArray(accounts)
      ? accounts
      : parseAccountLines(accounts_text);

    if (parsedAccounts.length === 0) {
      return res.status(400).json({ success: false, detail: 'At least one account is required.' });
    }

    const submitted = [];
    const failed = [];
    const seenEmails = new Set();

    for (let idx = 0; idx < parsedAccounts.length; idx++) {
      const validated = validateG3mAccount(parsedAccounts[idx], seenEmails);
      if (!validated.ok) {
        failed.push(validated.error);
        continue;
      }

      const result = await client.submitTaskWithRetry(cardKey, validated.payload);
      if (result.ok) {
        submitted.push({
          task_id: String(result.task.task_id),
          email: result.task.email || validated.email,
          status: result.task.status || 'pending',
          duplicate: result.duplicate,
          queue_position: result.task.queue_position ?? null,
          queue_total: result.task.queue_total ?? null,
        });
        continue;
      }

      failed.push({
        email: validated.email,
        error_code: result.error_code,
        reason: result.reason,
      });

      if (result.rateLimited) {
        for (let rest = idx + 1; rest < parsedAccounts.length; rest++) {
          const restEmail = String(parsedAccounts[rest]?.email || '').trim();
          if (restEmail) {
            failed.push({
              email: restEmail,
              error_code: 'rate_limited',
              reason: 'Đã bỏ qua do vượt giới hạn tốc độ từ hệ thống nguồn.',
            });
          }
        }
        break;
      }
    }

    return res.json({ success: true, provider: 'g3m', submitted, failed });
  }

  router.post('/submit-task', handleSubmitTask);
  router.post('/tasks/submit', handleSubmitTask);

  router.post('/tasks-by-card', async (req, res) => {
    const cardKey = extractCardKeyFromRequest(req);
    const { account_query = '', page = 1, page_size = 8 } = req.body || {};
    if (!cardKey) {
      return res.status(400).json({ success: false, detail: 'card_key is required.' });
    }

    try {
      const { res: upRes, data } = await client.request('/tasks?limit=100', { cardKey });
      if (!upRes.ok || !data?.success) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to load tasks.'));
      }

      const rawTasks = Array.isArray(data.tasks) ? data.tasks : [];
      const q = String(account_query || '').trim().toLowerCase();
      const filtered = q
        ? rawTasks.filter((t) =>
            [t.email, t.status, t.status_text, t.error_code, String(t.task_id)]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(q))
          )
        : rawTasks;

      const safeLimit = Math.min(50, Math.max(1, Number(page_size) || 8));
      const total = filtered.length;
      const totalPages = Math.max(1, Math.ceil(total / safeLimit));
      const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
      const start = (safePage - 1) * safeLimit;
      let pageItems = filtered.slice(start, start + safeLimit);

      const activeOnPage = pageItems.filter(
        (t) => !TERMINAL_STATUSES.has(String(t.status || '').toLowerCase())
      );
      if (activeOnPage.length > 0) {
        try {
          const { res: batchRes, data: batchData } = await client.request('/batch/status', {
            method: 'POST',
            body: {
              tasks: activeOnPage.map((t) => ({ cdk: cardKey, task_id: Number(t.task_id) })),
              cursor: 0,
            },
          });
          if (batchRes.ok && batchData?.success && Array.isArray(batchData.tasks)) {
            const byId = new Map(batchData.tasks.map((item) => [String(item.task_id), item]));
            pageItems = pageItems.map((item) => ({
              ...item,
              ...(byId.get(String(item.task_id)) || {}),
            }));
          }
        } catch {
          // fall back to cached /tasks list
        }
      }

      const normalizedTasks = await Promise.all(
        pageItems.map(async (item) => {
          const status = String(item.status || '').toLowerCase();
          let detail = client.getCachedDetail(cardKey, item.task_id);
          if ((status === 'success' || status === 'failed') && !detail) {
            detail = await client.fetchTaskDetailCached(cardKey, item.task_id);
          }
          return normalizeTask(item, detail);
        })
      );

      return res.json({
        success: true,
        provider: 'g3m',
        tasks: normalizedTasks,
        total,
        page: safePage,
        page_size: safeLimit,
      });
    } catch (err) {
      return res.status(502).json({
        success: false,
        error_code: 'upstream_unavailable',
        detail: `G3M upstream error: ${err instanceof Error ? err.message : 'Connection failed'}`,
      });
    }
  });

  router.post('/stream', createG3mStreamHandler(client, options));

  router.post('/tasks/export-by-card', async (req, res) => {
    const cardKey = extractCardKeyFromRequest(req);
    const q = String(req.body?.account_query || '').trim().toLowerCase();
    if (!cardKey) {
      return res.status(400).json({ success: false, detail: 'card_key is required.' });
    }

    try {
      const { res: upRes, data } = await client.request('/tasks?limit=100', { cardKey });
      if (!upRes.ok || !data?.success) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to export tasks.'));
      }

      const candidates = (Array.isArray(data.tasks) ? data.tasks : []).filter((t) => {
        if (String(t.status || '').toLowerCase() !== 'success') return false;
        if (q && !String(t.email || '').toLowerCase().includes(q)) return false;
        return true;
      });

      const accounts = [];
      for (const t of candidates) {
        const detail = await client.fetchTaskDetailCached(cardKey, t.task_id);
        accounts.push({
          task_id: String(t.task_id),
          email: t.email || '',
          status: t.status,
          result_link: detail?.result_url || '',
        });
      }

      return res.json({ success: true, provider: 'g3m', accounts });
    } catch (err) {
      return res.status(502).json({
        success: false,
        error_code: 'upstream_unavailable',
        detail: `G3M upstream error: ${err instanceof Error ? err.message : 'Connection failed'}`,
      });
    }
  });

  router.post('/account/cancel', (_req, res) => {
    return res.status(400).json({
      success: false,
      error_code: 'cancel_not_supported',
      detail: 'Nguồn G3M không hỗ trợ huỷ task sau khi đã gửi.',
    });
  });

  router.post('/card/redeem', async (req, res) => {
    const cardKey = extractCardKeyFromRequest(req);
    const { source_card_key, source_card_keys } = req.body || {};
    if (!cardKey) {
      return res.status(400).json({ success: false, detail: 'card_key is required.' });
    }

    const uniqueSources = extractUniqueMergeSources(
      cardKey,
      source_card_key,
      source_card_keys
    );

    if (uniqueSources.length === 0) {
      return res.status(400).json({
        success: false,
        error_code: 'invalid_merge',
        detail: 'Vui lòng nhập ít nhất 1 mã CDK nguồn khác với thẻ hiện tại.',
      });
    }
    if (uniqueSources.length > 99) {
      return res.status(400).json({
        success: false,
        error_code: 'invalid_merge',
        detail: 'Chỉ có thể gộp tối đa 99 mã CDK nguồn cùng lúc.',
      });
    }

    try {
      const { res: upRes, data } = await client.request('/cdk/merge', {
        method: 'POST',
        cardKey,
        body: { cdks: uniqueSources },
      });

      if (!upRes.ok || !data?.success || !Array.isArray(data.keys) || !data.keys[0]?.cdk) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to merge CDKs.'));
      }

      const merged = data.keys[0];
      const totalRemaining = Number(merged.remaining ?? data.total_remaining ?? 0);
      return res.json({
        success: true,
        provider: 'g3m',
        action: 'merge',
        new_card_key: merged.cdk,
        masked_key: maskCardKey(merged.cdk),
        transferred_quota: String(totalRemaining),
        remaining_quota: String(totalRemaining),
        total_quota: String(totalRemaining),
        remaining_quota_units: totalRemaining * 2,
        total_quota_units: totalRemaining * 2,
      });
    } catch (err) {
      return res.status(502).json({
        success: false,
        error_code: 'upstream_unavailable',
        detail: `G3M upstream error: ${err instanceof Error ? err.message : 'Connection failed'}`,
      });
    }
  });

  return router;
}
