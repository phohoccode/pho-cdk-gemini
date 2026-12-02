import { Router } from 'express';
import crypto from 'node:crypto';
import { store, formatQuota } from '../store.js';
import { taskEvents, scheduleTaskSimulation, cancelScheduledTask, emitTaskUpdate } from '../worker.js';

export const apiRouter = Router();

function maskCardKey(key) {
  const clean = String(key || '').trim();
  if (clean.length <= 10) return clean;
  return `${clean.slice(0, 6)}..${clean.slice(-4)}`;
}

function formatCardResponse(card) {
  return {
    valid: true,
    is_active: card.is_active,
    masked_key: maskCardKey(card.card_key),
    remaining_quota: formatQuota(card.remaining_quota_units),
    total_quota: formatQuota(card.total_quota_units),
    remaining_quota_units: card.remaining_quota_units,
    total_quota_units: card.total_quota_units,
    telegram_chat_id: card.telegram_chat_id || '',
  };
}

function makeTaskId() {
  return `tsk_${crypto.randomBytes(6).toString('hex')}`;
}

function parseAccountsText(accountsText) {
  return String(accountsText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const normalized = line.includes('----')
        ? line.split('----')
        : line.includes('|')
        ? line.split('|')
        : line.includes('\t')
        ? line.split('\t')
        : line.split('/');
      const parts = normalized.map((p) => p.trim());
      return {
        email: parts[0] || '',
        password: parts[1] || '',
        twofa_key: parts.slice(2).join(' ').trim(),
      };
    });
}

// 1. Verify Card
apiRouter.post('/verify-card', (req, res) => {
  const { card_key } = req.body || {};
  if (!card_key || typeof card_key !== 'string' || !card_key.trim()) {
    return res.status(400).json({ valid: false, detail: 'card_key is required.' });
  }
  const card = store.findCard(card_key);
  if (!card) {
    return res.status(404).json({ valid: false, detail: 'Card key not found.' });
  }
  return res.json(formatCardResponse(card));
});

// 2. Settings
apiRouter.get('/settings', (_req, res) => {
  const db = store.ensureLoaded();
  return res.json({ success: true, settings: db.settings });
});

// 3. Plans
apiRouter.get('/plans', (_req, res) => {
  const db = store.ensureLoaded();
  return res.json({
    success: true,
    plans: db.plans.filter((p) => p.is_active !== false),
  });
});

// 4. Queue activity
apiRouter.get('/queue-activity', (_req, res) => {
  return res.json({ success: true, ...store.getQueueActivity() });
});

// 5. Submit task (supports both upstream accounts_text and accounts[])
function handleSubmitTask(req, res) {
  const db = store.ensureLoaded();
  if (db.settings.maintenance_mode) {
    return res.status(503).json({
      success: false,
      detail: 'The service is under maintenance and is not accepting new tasks.',
    });
  }

  const { card_key, service_type = 'subscribe', plan_id, accounts, accounts_text } = req.body || {};
  const card = store.findCard(card_key);
  if (!card) {
    return res.status(404).json({ success: false, detail: 'Card key not found.' });
  }
  if (!card.is_active) {
    return res.status(403).json({ success: false, detail: 'Card key is inactive.' });
  }
  if (!['link_only', 'subscribe'].includes(service_type)) {
    return res.status(400).json({ success: false, detail: 'Invalid service_type.' });
  }

  const parsedAccounts = Array.isArray(accounts)
    ? accounts
    : parseAccountsText(accounts_text);
  if (parsedAccounts.length === 0) {
    return res.status(400).json({ success: false, detail: 'At least one account is required.' });
  }

  const costUnits = service_type === 'link_only' ? 1 : 2;
  const selectedPlan = plan_id || db.plans[0]?.id || 1;
  const submitted = [];
  const failed = [];
  const seenEmails = new Set();

  for (const item of parsedAccounts) {
    const email = String(item?.email || '').trim();
    const password = String(item?.password || '').trim();
    const twofaKey = String(item?.twofa_key || item?.['2fa'] || '').trim();

    if (!email || !email.includes('@')) {
      failed.push({ email: email || '(empty)', reason: 'Invalid email address.' });
      continue;
    }
    if (!password) {
      failed.push({ email, reason: 'Missing password.' });
      continue;
    }
    const emailKey = email.toLowerCase();
    if (seenEmails.has(emailKey)) {
      failed.push({ email, reason: 'Duplicate account in request.' });
      continue;
    }
    seenEmails.add(emailKey);

    if (card.remaining_quota_units < costUnits) {
      failed.push({ email, reason: 'Insufficient remaining quota.' });
      continue;
    }

    card.remaining_quota_units -= costUnits;
    const now = new Date().toISOString();
    const taskId = makeTaskId();
    const task = {
      task_id: taskId,
      account_id: taskId,
      card_key: card.card_key,
      plan_id: selectedPlan,
      service_type,
      email,
      password,
      twofa_key: twofaKey,
      status: 'queued',
      charged_units: costUnits,
      result_link: '',
      message: '',
      error_message: '',
      created_at: now,
      updated_at: now,
      completed_at: null,
    };
    db.tasks.unshift(task);
    submitted.push({
      task_id: task.task_id,
      email: task.email,
      status: task.status,
      service_type: task.service_type,
      charged_units: costUnits,
    });
  }

  store.save();
  for (const item of submitted) {
    scheduleTaskSimulation(item.task_id);
  }

  return res.json({
    success: true,
    submitted,
    failed,
    card: formatCardResponse(card),
  });
}

apiRouter.post('/submit-task', handleSubmitTask);
apiRouter.post('/tasks/submit', handleSubmitTask);

// 6. List tasks by card
apiRouter.post('/tasks-by-card', (req, res) => {
  const db = store.ensureLoaded();
  const { card_key, account_query = '', page = 1, page_size = 8 } = req.body || {};
  const cardKey = String(card_key || '').trim().toUpperCase();
  if (!cardKey) {
    return res.status(400).json({ success: false, detail: 'card_key is required.' });
  }

  const q = String(account_query || '').trim().toLowerCase();
  const safeLimit = Math.min(50, Math.max(1, Number(page_size) || 8));
  let list = db.tasks.filter((t) => t.card_key.toUpperCase() === cardKey);
  if (q) {
    list = list.filter(
      (t) =>
        t.email.toLowerCase().includes(q) ||
        t.status.toLowerCase().includes(q) ||
        t.task_id.toLowerCase().includes(q)
    );
  }

  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (safePage - 1) * safeLimit;
  const items = list.slice(start, start + safeLimit);

  return res.json({
    success: true,
    tasks: items,
    total,
    page: safePage,
    page_size: safeLimit,
  });
});

// 7. Stream SSE (POST /api/stream)
apiRouter.post('/stream', (req, res) => {
  const cardKey = String(req.body?.card_key || '').trim().toUpperCase();
  if (!cardKey) {
    return res.status(400).json({ success: false, detail: 'card_key is required.' });
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(`event: hello\ndata: ${JSON.stringify({ interval: 2.5, heartbeat: 20 })}\n\n`);

  const listener = (payload) => {
    if (payload?.task) {
      res.write(`event: task\ndata: ${JSON.stringify(payload.task)}\n\n`);
    }
  };
  taskEvents.on(`card:${cardKey}`, listener);

  const heartbeat = setInterval(() => {
    res.write(': ping\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    taskEvents.off(`card:${cardKey}`, listener);
  });
});

// 8. Export by card
apiRouter.post('/tasks/export-by-card', (req, res) => {
  const db = store.ensureLoaded();
  const cardKey = String(req.body?.card_key || '').trim().toUpperCase();
  const q = String(req.body?.account_query || '').trim().toLowerCase();
  if (!cardKey) {
    return res.status(400).json({ success: false, detail: 'card_key is required.' });
  }

  const accounts = db.tasks
    .filter((t) => {
      if (t.card_key.toUpperCase() !== cardKey) return false;
      if (q && !t.email.toLowerCase().includes(q)) return false;
      return Boolean(t.result_link || t.status === 'bind_success' || t.status === 'done');
    })
    .map((t) => ({
      task_id: t.task_id,
      email: t.email,
      status: t.status,
      result_link: t.result_link,
    }));

  return res.json({ success: true, accounts });
});

// 9. Cancel account/task
apiRouter.post('/account/cancel', (req, res) => {
  const db = store.ensureLoaded();
  const { card_key, account_id, task_id } = req.body || {};
  const card = store.findCard(card_key);
  if (!card) {
    return res.status(404).json({ success: false, detail: 'Card key not found.' });
  }

  const targetId = account_id || task_id;
  const targets = db.tasks.filter(
    (t) =>
      t.card_key === card.card_key &&
      t.status === 'queued' &&
      (!targetId || t.task_id === targetId || t.account_id === targetId)
  );

  let refundedUnits = 0;
  for (const task of targets) {
    cancelScheduledTask(task.task_id);
    task.status = 'cancelled';
    task.message = 'Cancelled by user.';
    task.completed_at = new Date().toISOString();
    task.updated_at = task.completed_at;
    refundedUnits += task.charged_units;
    card.remaining_quota_units += task.charged_units;
    task.charged_units = 0;
  }

  store.save();
  for (const task of targets) {
    emitTaskUpdate(task);
  }

  return res.json({
    success: true,
    cancelled_count: targets.length,
    refunded_units: refundedUnits,
    refunded_quota: formatQuota(refundedUnits),
    remaining_quota: formatQuota(card.remaining_quota_units),
    total_quota: formatQuota(card.total_quota_units),
    remaining_quota_units: card.remaining_quota_units,
    total_quota_units: card.total_quota_units,
  });
});

// 10. Redeem (Recharge)
apiRouter.post('/card/redeem', (req, res) => {
  const { card_key, target_card_key, source_card_key } = req.body || {};
  const target = store.findCard(card_key || target_card_key);
  const source = store.findCard(source_card_key);

  if (!target) {
    return res.status(404).json({ success: false, detail: 'Target card key not found.' });
  }
  if (!source) {
    return res.status(404).json({ success: false, detail: 'Source card key not found.' });
  }
  if (target.card_key === source.card_key) {
    return res.status(400).json({ success: false, detail: 'Source and target cards must be different.' });
  }
  if (!source.is_active || source.remaining_quota_units <= 0) {
    return res.status(400).json({ success: false, detail: 'Source card has no remaining quota.' });
  }

  const transferredUnits = source.remaining_quota_units;
  target.remaining_quota_units += transferredUnits;
  target.total_quota_units += transferredUnits;
  source.remaining_quota_units = 0;
  source.is_active = false;
  store.save();

  return res.json({
    success: true,
    transferred_quota: formatQuota(transferredUnits),
    remaining_quota: formatQuota(target.remaining_quota_units),
    total_quota: formatQuota(target.total_quota_units),
    remaining_quota_units: target.remaining_quota_units,
    total_quota_units: target.total_quota_units,
  });
});

// 11. Telegram Bot info
apiRouter.get('/telegram-bot', (_req, res) => {
  return res.json({ available: false, username: '' });
});
