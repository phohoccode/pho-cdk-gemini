import { extractCardKeyFromRequest } from '../../utils/cardFormat.js';
import { extractRetryAfterSeconds, sleep } from './client.js';
import { normalizeTask, TERMINAL_STATUSES } from './mapper.js';

const DETAIL_FETCH_CONCURRENCY = 4;

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(limit, items.length);

  async function runWorker() {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

export function createG3mStreamHandler(client, options = {}) {
  const pollIntervalMs = Number(options.pollIntervalMs) || 10000;

  return function handleG3mStream(req, res) {
    const cardKey = extractCardKeyFromRequest(req);
    const rawIds = Array.isArray(req.body?.task_ids) ? req.body.task_ids : [];
    const activeIds = new Set(
      rawIds.map((id) => Number(id)).filter((n) => Number.isFinite(n) && n > 0)
    );

    if (!cardKey) {
      return res.status(400).json({ success: false, detail: 'card_key is required.' });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    res.write(
      `event: hello\ndata: ${JSON.stringify({ interval: pollIntervalMs / 1000, heartbeat: 20 })}\n\n`
    );

    const abortController = new AbortController();
    let closed = false;
    let cursor = 0;

    const heartbeat = setInterval(() => {
      if (!closed) res.write(': ping\n\n');
    }, 20000);

    res.on('close', () => {
      if (!res.writableFinished) {
        closed = true;
        clearInterval(heartbeat);
        abortController.abort();
      }
    });

    (async () => {
      try {
        while (!closed && activeIds.size > 0) {
          let nextWaitMs = pollIntervalMs;
          try {
            const batchTasks = Array.from(activeIds)
              .slice(0, 200)
              .map((task_id) => ({ cdk: cardKey, task_id }));

            const { res: batchRes, data: batchData } = await client.request('/batch/status', {
              method: 'POST',
              body: { tasks: batchTasks, cursor },
              signal: abortController.signal,
            });

            if (batchRes.status === 429) {
              const retrySec = extractRetryAfterSeconds(batchRes, batchData) || 15;
              nextWaitMs = Math.max(10, retrySec) * 1000;
            } else if (batchRes.ok && batchData?.success && Array.isArray(batchData.tasks)) {
              cursor = Number(batchData.next_cursor ?? 0);
              const detailTargets = batchData.tasks.filter((rawTask) => {
                const status = String(rawTask.status || '').toLowerCase();
                return status === 'success' || status === 'failed';
              });

              const detailByTaskId = new Map();
              if (detailTargets.length > 0 && !closed) {
                const details = await mapWithConcurrency(
                  detailTargets,
                  DETAIL_FETCH_CONCURRENCY,
                  async (rawTask) => {
                    if (closed) return null;
                    return client.fetchTaskDetailCached(
                      cardKey,
                      rawTask.task_id,
                      abortController.signal
                    );
                  }
                );
                detailTargets.forEach((rawTask, idx) => {
                  if (details[idx]) {
                    detailByTaskId.set(rawTask.task_id, details[idx]);
                  }
                });
              }

              for (const rawTask of batchData.tasks) {
                if (closed) break;
                const status = String(rawTask.status || '').toLowerCase();
                const detail = detailByTaskId.get(rawTask.task_id) ?? null;
                const normalized = normalizeTask(rawTask, detail);
                res.write(`event: task\ndata: ${JSON.stringify(normalized)}\n\n`);
                if (TERMINAL_STATUSES.has(status)) {
                  activeIds.delete(Number(rawTask.task_id));
                }
              }
            }
          } catch (err) {
            if (closed || err?.name === 'AbortError') break;
          }

          if (closed || activeIds.size === 0) break;
          await sleep(nextWaitMs, abortController.signal);
        }
      } catch {
        // aborted on client close
      } finally {
        clearInterval(heartbeat);
        if (!res.writableEnded) res.end();
      }
    })();
  };
}
