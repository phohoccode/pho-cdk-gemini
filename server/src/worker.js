import { EventEmitter } from 'node:events';
import { store, formatQuota } from './store.js';

export const taskEvents = new EventEmitter();
taskEvents.setMaxListeners(100);

const activeTimers = new Map();

function randomToken(len = 12) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function emitTaskUpdate(task) {
  const card = store.findCard(task.card_key);
  taskEvents.emit(`card:${task.card_key}`, {
    type: 'task_update',
    task,
    card: card
      ? {
          remaining_quota: formatQuota(card.remaining_quota_units),
          total_quota: formatQuota(card.total_quota_units),
          remaining_quota_units: card.remaining_quota_units,
          total_quota_units: card.total_quota_units,
        }
      : null,
  });
}

export function scheduleTaskSimulation(taskId) {
  if (process.env.DISABLE_TASK_SIMULATION === '1') {
    return;
  }

  const runDelay = 1200 + Math.floor(Math.random() * 1000);
  const timer1 = setTimeout(() => {
    const db = store.ensureLoaded();
    const task = db.tasks.find((t) => t.task_id === taskId);
    if (!task || task.status !== 'queued') {
      activeTimers.delete(taskId);
      return;
    }

    task.status = 'running';
    task.updated_at = new Date().toISOString();
    store.save();
    emitTaskUpdate(task);

    const finishDelay = 2000 + Math.floor(Math.random() * 2500);
    const timer2 = setTimeout(() => {
      const latestDb = store.ensureLoaded();
      const target = latestDb.tasks.find((t) => t.task_id === taskId);
      if (!target || target.status !== 'running') {
        activeTimers.delete(taskId);
        return;
      }

      const roll = Math.random();
      const promoLink = `https://one.google.com/offer/promo?code=${randomToken(14)}`;

      if (target.service_type === 'link_only') {
        if (roll < 0.85) {
          target.status = 'done';
          target.result_link = promoLink;
          target.message = 'Promo link extracted successfully.';
        } else {
          target.status = 'failed';
          target.error_message = 'Account is not eligible for promo link.';
          // Refund 0.5 quota (1 unit) on full failure
          const card = store.findCard(target.card_key);
          if (card) {
            card.remaining_quota_units += target.charged_units;
            target.charged_units = 0;
          }
        }
      } else {
        // Full subscription: success (-1 / 2 units), bind_failed (-0.5 / 1 unit + returns link), failed (refund)
        if (roll < 0.65) {
          target.status = 'bind_success';
          target.result_link = promoLink;
          target.message = 'Subscription activated successfully.';
        } else if (roll < 0.9) {
          target.status = 'bind_failed';
          target.result_link = promoLink;
          target.message = 'Payment binding failed (-0.5 quota); promo link returned.';
          const card = store.findCard(target.card_key);
          if (card && target.charged_units > 1) {
            card.remaining_quota_units += 1;
            target.charged_units = 1;
          }
        } else {
          target.status = 'failed';
          target.error_message = 'Authentication challenge could not be completed.';
          const card = store.findCard(target.card_key);
          if (card) {
            card.remaining_quota_units += target.charged_units;
            target.charged_units = 0;
          }
        }
      }

      target.completed_at = new Date().toISOString();
      target.updated_at = target.completed_at;
      store.save();
      store.recordQueueCompletion(Date.now());
      emitTaskUpdate(target);
      activeTimers.delete(taskId);
    }, finishDelay);

    activeTimers.set(taskId, timer2);
  }, runDelay);

  activeTimers.set(taskId, timer1);
}

export function cancelScheduledTask(taskId) {
  const timer = activeTimers.get(taskId);
  if (timer) {
    clearTimeout(timer);
    activeTimers.delete(taskId);
  }
}
