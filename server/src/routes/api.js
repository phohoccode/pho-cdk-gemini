import { Router } from 'express';
import { store } from '../store.js';
import { taskEvents } from '../worker.js';
import {
  verifyLocalCard,
  submitLocalTasks,
  listLocalTasks,
  exportLocalTasks,
  cancelLocalTask,
  redeemLocalCard,
} from '../services/localCardService.js';

export const apiRouter = Router();

apiRouter.post('/verify-card', (req, res) => {
  const { status, body } = verifyLocalCard(req.body?.card_key);
  return res.status(status).json(body);
});

apiRouter.get('/settings', (_req, res) => {
  const db = store.ensureLoaded();
  return res.json({ success: true, settings: db.settings });
});

apiRouter.get('/plans', (_req, res) => {
  const db = store.ensureLoaded();
  return res.json({
    success: true,
    plans: db.plans.filter((p) => p.is_active !== false),
  });
});

apiRouter.get('/queue-activity', (_req, res) => {
  return res.json({ success: true, ...store.getQueueActivity() });
});

function handleSubmitTask(req, res) {
  const { status, body } = submitLocalTasks(req.body || {});
  return res.status(status).json(body);
}

apiRouter.post('/submit-task', handleSubmitTask);
apiRouter.post('/tasks/submit', handleSubmitTask);

apiRouter.post('/tasks-by-card', (req, res) => {
  const { status, body } = listLocalTasks(req.body || {});
  return res.status(status).json(body);
});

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

  res.on('close', () => {
    clearInterval(heartbeat);
    taskEvents.off(`card:${cardKey}`, listener);
  });
});

apiRouter.post('/tasks/export-by-card', (req, res) => {
  const { status, body } = exportLocalTasks(req.body || {});
  return res.status(status).json(body);
});

apiRouter.post('/account/cancel', (req, res) => {
  const { status, body } = cancelLocalTask(req.body || {});
  return res.status(status).json(body);
});

apiRouter.post('/card/redeem', (req, res) => {
  const { status, body } = redeemLocalCard(req.body || {});
  return res.status(status).json(body);
});

apiRouter.get('/telegram-bot', (_req, res) => {
  return res.json({ available: false, username: '' });
});
