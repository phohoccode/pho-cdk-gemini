import { Router } from 'express';
import { parseAccountLines } from '../../utils/accountParser.js';
import { extractCardKeyFromRequest, maskCardKey } from '../../utils/cardFormat.js';
import { createG3mClient, formatUpstreamErrorDetail } from './client.js';
import {
  buildErrorPayload,
  normalizeBalanceResponse,
  normalizeTask,
  TERMINAL_STATUSES,
} from './mapper.js';
import { translateG3mMessageVi } from './messages.js';
import { createG3mStreamHandler } from './stream.js';
import { extractUniqueMergeSources, validateG3mAccount } from './validator.js';

export function createG3mRouter(g3mBaseUrl, options = {}) {
  const client = createG3mClient(g3mBaseUrl);
  const router = Router();

  function handleUpstreamConnectionError(res, err, { includeValid = false } = {}) {
    console.error('[G3M upstream error]', err?.cause || err);
    const localized = translateG3mMessageVi('upstream_unavailable', '');
    return res.status(502).json({
      success: false,
      ...(includeValid ? { valid: false } : {}),
      error_code: 'upstream_unavailable',
      message: localized,
      detail: `G3M upstream error: ${formatUpstreamErrorDetail(err)}`,
    });
  }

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
      return handleUpstreamConnectionError(res, err, { includeValid: true });
    }
  });

  router.get('/maintenance', async (_req, res) => {
    try {
      const { res: upRes, data } = await client.request('/maintenance');
      if (!upRes.ok || !data?.success) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to load maintenance status.'));
      }
      return res.json({
        success: true,
        provider: 'g3m',
        maintenance: data.maintenance || { enabled: false, reason: '' },
        queue: data.queue || { queued: 0, subscribing: 0, updated_at: Math.floor(Date.now() / 1000) },
      });
    } catch (err) {
      return handleUpstreamConnectionError(res, err);
    }
  });

  router.post('/check', async (req, res) => {
    const cardKey = extractCardKeyFromRequest(req);
    if (!cardKey) {
      return res.status(400).json({ success: false, detail: 'card_key is required.' });
    }
    try {
      const { res: upRes, data } = await client.request('/check', {
        method: 'POST',
        cardKey,
        body: { refresh: req.body?.refresh !== false },
      });
      if (!upRes.ok || !data?.success) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to check G3M CDK.'));
      }
      return res.json({
        ...normalizeBalanceResponse(cardKey, data),
        success: true,
        refresh_complete: Boolean(data.refresh_complete),
        tasks: Array.isArray(data.tasks) ? data.tasks.map((t) => normalizeTask(t)) : [],
      });
    } catch (err) {
      return handleUpstreamConnectionError(res, err);
    }
  });

  router.get('/queue-activity', async (req, res) => {
    const cardKey = extractCardKeyFromRequest(req);
    try {
      const { res: upRes, data } = cardKey
        ? await client.request('/queue', { cardKey })
        : await client.request('/maintenance');
      if (!upRes.ok || !data?.success) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to load queue status.'));
      }
      return res.json({
        success: true,
        provider: 'g3m',
        maintenance: data.maintenance || { enabled: false, reason: '' },
        queue: data.queue || { queued: 0, subscribing: 0, updated_at: Math.floor(Date.now() / 1000) },
      });
    } catch (err) {
      return handleUpstreamConnectionError(res, err);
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
      return handleUpstreamConnectionError(res, err);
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
      return handleUpstreamConnectionError(res, err);
    }
  });

  router.post('/account/cancel', async (req, res) => {
    const cardKey = extractCardKeyFromRequest(req);
    const taskId = String(req.body?.account_id || req.body?.task_id || '').trim();
    if (!cardKey || !taskId) {
      return res.status(400).json({
        success: false,
        detail: 'card_key and account_id/task_id are required.',
      });
    }

    try {
      const { res: upRes, data } = await client.request(
        `/tasks/${encodeURIComponent(taskId)}/cancel`,
        {
          method: 'POST',
          cardKey,
        }
      );
      if (!upRes.ok || !data?.success) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to cancel G3M task.'));
      }

      const remaining = Number(data.remaining_uses ?? data.task?.remaining_uses ?? 0);
      return res.json({
        success: true,
        provider: 'g3m',
        cancelled_count: Number(data.cancelled ?? 1),
        remaining_quota: String(remaining),
        remaining_quota_units: remaining * 2,
        refunded_units: 2,
        message: 'Đã huỷ hàng chờ và hoàn lại lượt.',
        ...(data.task ? { task: normalizeTask(data.task) } : {}),
      });
    } catch (err) {
      return handleUpstreamConnectionError(res, err);
    }
  });

  router.post('/card/replace', async (req, res) => {
    const cardKey = extractCardKeyFromRequest(req);
    if (!cardKey) {
      return res.status(400).json({ success: false, detail: 'card_key is required.' });
    }

    try {
      const { res: upRes, data } = await client.request('/cdk/replace', {
        method: 'POST',
        cardKey,
        body: {},
      });
      if (!upRes.ok || !data?.success || !Array.isArray(data.keys) || !data.keys[0]?.cdk) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to replace G3M CDK.'));
      }

      const replaced = data.keys[0];
      const totalRemaining = Number(replaced.remaining ?? data.total_remaining ?? 0);
      return res.json({
        success: true,
        provider: 'g3m',
        action: 'replace',
        new_card_key: replaced.cdk,
        masked_key: maskCardKey(replaced.cdk),
        remaining_quota: String(totalRemaining),
        total_quota: String(totalRemaining),
        remaining_quota_units: totalRemaining * 2,
        total_quota_units: totalRemaining * 2,
      });
    } catch (err) {
      return handleUpstreamConnectionError(res, err);
    }
  });

  router.post('/card/split', async (req, res) => {
    const cardKey = extractCardKeyFromRequest(req);
    if (!cardKey) {
      return res.status(400).json({ success: false, detail: 'card_key is required.' });
    }

    const { quantity, parts } = req.body || {};
    const hasQuantity = quantity !== undefined && quantity !== null && quantity !== '';
    const hasParts = Array.isArray(parts) && parts.length > 0;

    if ((hasQuantity && hasParts) || (!hasQuantity && !hasParts)) {
      return res.status(400).json({
        success: false,
        error_code: 'invalid_split',
        detail: 'Chọn đúng 1 chế độ tách: quantity (chia đều) hoặc parts (tuỳ chỉnh).',
      });
    }

    let splitBody;
    if (hasQuantity) {
      const qty = Number(quantity);
      if (!Number.isInteger(qty) || qty < 2 || qty > 100) {
        return res.status(400).json({
          success: false,
          error_code: 'invalid_split',
          detail: 'Số lượng thẻ cần tách phải là số nguyên từ 2 đến 100.',
        });
      }
      splitBody = { quantity: qty };
    } else {
      const parsedParts = parts.map((n) => Number(n));
      if (
        parsedParts.length < 2 ||
        parsedParts.length > 100 ||
        parsedParts.some((n) => !Number.isInteger(n) || n <= 0)
      ) {
        return res.status(400).json({
          success: false,
          error_code: 'invalid_split',
          detail: 'Danh sách lượt tách phải gồm 2–100 số nguyên dương.',
        });
      }
      splitBody = { parts: parsedParts };
    }

    try {
      const { res: upRes, data } = await client.request('/cdk/split', {
        method: 'POST',
        cardKey,
        body: splitBody,
      });
      if (!upRes.ok || !data?.success || !Array.isArray(data.keys)) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to split G3M CDK.'));
      }

      return res.json({
        success: true,
        provider: 'g3m',
        action: 'split',
        distribution: data.distribution || (hasQuantity ? 'equal' : 'custom'),
        output_count: Number(data.output_count ?? data.keys.length),
        total_remaining: Number(data.total_remaining ?? 0),
        keys: data.keys.map((k) => ({
          cdk: k.cdk,
          masked_key: maskCardKey(k.cdk),
          remaining: Number(k.remaining ?? 0),
        })),
      });
    } catch (err) {
      return handleUpstreamConnectionError(res, err);
    }
  });

  router.post('/batch/check', async (req, res) => {
    const rawCdks = Array.isArray(req.body?.cdks)
      ? req.body.cdks
      : String(req.body?.cdks_text || '')
          .split(/[\r\n,;]+/)
          .map((s) => s.trim())
          .filter(Boolean);

    if (rawCdks.length === 0 || rawCdks.length > 200) {
      return res.status(400).json({
        success: false,
        error_code: 'invalid_batch',
        detail: 'Vui lòng nhập từ 1 đến 200 mã CDK G3M.',
      });
    }

    try {
      const { res: upRes, data } = await client.request('/batch/check', {
        method: 'POST',
        body: {
          cdks: rawCdks,
          cursor: Number(req.body?.cursor ?? 0) || 0,
        },
      });
      if (!upRes.ok || !data?.success) {
        return res
          .status(upRes.status || 502)
          .json(buildErrorPayload(upRes.status, data, 'Failed to batch check G3M CDKs.'));
      }

      return res.json({
        ...data,
        provider: 'g3m',
      });
    } catch (err) {
      return handleUpstreamConnectionError(res, err);
    }
  });

  router.post('/batch/tasks', async (req, res) => {
    const rawEntries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    if (rawEntries.length === 0 || rawEntries.length > 200) {
      return res.status(400).json({
        success: false,
        error_code: 'invalid_batch',
        detail: 'Batch cần từ 1 đến 200 cặp CDK/tài khoản.',
      });
    }

    const entries = [];
    for (let i = 0; i < rawEntries.length; i++) {
      const item = rawEntries[i] || {};
      const cdk = String(item.cdk || item.card_key || '').trim();
      if (!cdk) {
        return res.status(400).json({
          success: false,
          error_code: 'invalid_cdk',
          detail: `Dòng ${i + 1}: thiếu mã CDK.`,
        });
      }
      const validated = validateG3mAccount(item, new Set());
      if (!validated.ok) {
        return res.status(400).json({
          success: false,
          error_code: validated.error.error_code,
          detail: `Dòng ${i + 1} (${validated.error.email}): ${validated.error.reason}`,
        });
      }
      entries.push({ cdk, ...validated.payload });
    }

    const result = await client.submitBatchTasksWithRetry(entries);
    if (!result.ok) {
      return res
        .status(result.status || 502)
        .json(buildErrorPayload(result.status, result.data || result, result.reason));
    }

    return res.status(result.status || 201).json({
      ...result.data,
      provider: 'g3m',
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
      return handleUpstreamConnectionError(res, err);
    }
  });

  return router;
}
