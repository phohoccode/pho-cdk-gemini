import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pixel-api-test-'));
process.env.DB_PATH = path.join(tempDir, 'db.json');
process.env.DISABLE_TASK_SIMULATION = '1';

const { createApp } = await import('../src/index.js');
const { store } = await import('../src/store.js');
const { parseAccountLines } = await import('../src/utils/accountParser.js');
const { maskCardKey, formatQuota } = await import('../src/utils/cardFormat.js');
const { resolveProvider } = await import('../src/providers/registry.js');
const { normalizeTask } = await import('../src/providers/g3m/index.js');

let server;
let baseUrl;

describe('Pho CDK Local API', () => {
  before(async () => {
    store.resetForTest();
    const app = createApp({ upstreamUrl: '' });
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('verifies seed card key and rejects invalid card key', async () => {
    const okRes = await fetch(`${baseUrl}/api/verify-card`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ card_key: 'PIXEL-DEMO-1234-5678' }),
    });
    assert.equal(okRes.status, 200);
    const okData = await okRes.json();
    assert.equal(okData.valid, true);
    assert.equal(okData.remaining_quota, '10');
    assert.equal(okData.remaining_quota_units, 20);

    const badRes = await fetch(`${baseUrl}/api/verify-card`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ card_key: 'INVALID-KEY' }),
    });
    assert.equal(badRes.status, 404);
  });

  it('loads settings, plans, and 24-cell queue activity', async () => {
    const [settingsRes, plansRes, activityRes] = await Promise.all([
      fetch(`${baseUrl}/api/settings`),
      fetch(`${baseUrl}/api/plans`),
      fetch(`${baseUrl}/api/queue-activity`),
    ]);
    assert.equal(settingsRes.status, 200);
    assert.equal(plansRes.status, 200);
    assert.equal(activityRes.status, 200);

    const plans = await plansRes.json();
    assert.ok(plans.plans.length >= 2);
    const activity = await activityRes.json();
    assert.equal(activity.cells.length, 24);
  });

  it('submits tasks via accounts_text, lists them, and cancels queued task', async () => {
    const submitRes = await fetch(`${baseUrl}/api/submit-task`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        card_key: 'PIXEL-DEMO-1234-5678',
        service_type: 'subscribe',
        plan_id: 1,
        accounts_text: 'user1@gmail.com|pw1|JBSWY3DPEHPK3PXP\nuser1@gmail.com|pw1|JBSWY3DPEHPK3PXP',
      }),
    });
    assert.equal(submitRes.status, 200);
    const submitData = await submitRes.json();
    assert.equal(submitData.submitted.length, 1);
    assert.equal(submitData.failed.length, 1);

    const taskId = submitData.submitted[0].task_id;
    const listRes = await fetch(`${baseUrl}/api/tasks-by-card`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ card_key: 'PIXEL-DEMO-1234-5678', page: 1, page_size: 8 }),
    });
    const listData = await listRes.json();
    assert.equal(listData.tasks.length, 1);
    assert.equal(listData.tasks[0].task_id, taskId);

    const cancelRes = await fetch(`${baseUrl}/api/account/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ card_key: 'PIXEL-DEMO-1234-5678', account_id: taskId }),
    });
    const cancelData = await cancelRes.json();
    assert.equal(cancelData.cancelled_count, 1);
    assert.equal(cancelData.remaining_quota, '10');
  });

  it('redeems quota from source card to target card', async () => {
    const redeemRes = await fetch(`${baseUrl}/api/card/redeem`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        card_key: 'PIXEL-DEMO-1234-5678',
        source_card_key: 'PIXEL-RECH-1111-2222',
      }),
    });
    assert.equal(redeemRes.status, 200);
    const redeemData = await redeemRes.json();
    assert.equal(redeemData.transferred_quota, '5');
    assert.equal(redeemData.remaining_quota, '15');
  });

  it('proxies POST JSON requests to configured UPSTREAM_URL without aborting', async () => {
    let receivedBody = '';
    const mockUpstream = http.createServer((req, res) => {
      req.on('data', (chunk) => {
        receivedBody += chunk.toString();
      });
      req.on('end', () => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            valid: false,
            is_active: true,
            remaining_quota: '0',
            total_quota: '1',
            message: 'Thẻ đã hết lượt',
          })
        );
      });
    });

    await new Promise((resolve) => mockUpstream.listen(0, resolve));
    const upstreamPort = mockUpstream.address().port;
    const proxyApp = createApp({ upstreamUrl: `http://127.0.0.1:${upstreamPort}` });
    const proxyServer = await new Promise((resolve) => {
      const s = proxyApp.listen(0, () => resolve(s));
    });
    const proxyPort = proxyServer.address().port;

    try {
      const resp = await fetch(`http://127.0.0.1:${proxyPort}/api/verify-card`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ card_key: 'P3M-TEST-0000' }),
      });
      assert.equal(resp.status, 200);
      const json = await resp.json();
      assert.equal(json.message, 'Thẻ đã hết lượt');
      assert.deepEqual(JSON.parse(receivedBody), { card_key: 'P3M-TEST-0000' });
    } finally {
      await new Promise((resolve) => proxyServer.close(resolve));
      await new Promise((resolve) => mockUpstream.close(resolve));
    }
  });

  it('routes G3M- keys to G3M adapter: verify, submit with 202 retry, list, queue, and merge', async () => {
    const seenRequests = [];
    const seenIdempotencyKeys = [];
    let submitAttempt = 0;

    const mockG3m = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk.toString();
      });
      req.on('end', () => {
        seenRequests.push({ method: req.method, url: req.url, auth: req.headers.authorization });
        res.setHeader('Content-Type', 'application/json');

        if (req.method === 'GET' && req.url === '/balance') {
          const auth = req.headers.authorization || '';
          if (auth === 'Bearer G3M-EMPTY-0000') {
            res.writeHead(200);
            res.end(
              JSON.stringify({
                success: true,
                product: 'gemini_3_months',
                total_uses: 5,
                used_uses: 5,
                remaining_uses: 0,
                queue: { queued: 3, subscribing: 1, updated_at: 1795140000 },
              })
            );
            return;
          }
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              product: 'gemini_3_months',
              total_uses: 10,
              used_uses: 2,
              remaining_uses: 8,
              queue: { queued: 12, subscribing: 2, updated_at: 1795140000 },
            })
          );
          return;
        }

        if (req.method === 'GET' && req.url === '/queue') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              queue: { queued: 12, subscribing: 2, updated_at: 1795140000 },
            })
          );
          return;
        }

        if (req.method === 'POST' && req.url === '/tasks') {
          const payload = JSON.parse(body || '{}');
          seenIdempotencyKeys.push(req.headers['idempotency-key']);
          if (payload.email === 'auth@gmail.com') {
            submitAttempt += 1;
            if (submitAttempt === 1) {
              res.writeHead(202);
              res.end(
                JSON.stringify({
                  success: false,
                  error_code: 'submission_outcome_unknown',
                  message: 'Provider timed out; retry with same Idempotency-Key.',
                })
              );
              return;
            }
          }
          res.writeHead(201);
          res.end(
            JSON.stringify({
              success: true,
              task: {
                task_id: payload.email === 'auth@gmail.com' ? 2001 : 2002,
                email: payload.email,
                status: 'pending',
                remaining_uses: 7,
                queue_position: 4,
                queue_total: 12,
              },
            })
          );
          return;
        }

        if (req.method === 'GET' && req.url === '/tasks?limit=100') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              remaining_uses: 7,
              tasks: [
                {
                  task_id: 2001,
                  email: 'auth@gmail.com',
                  status: 'success',
                  status_text: 'Completed',
                  error_code: '',
                  refunded: false,
                  queue_position: null,
                  queue_total: 0,
                },
                {
                  task_id: 2002,
                  email: 'bad@gmail.com',
                  status: 'failed',
                  status_text: 'Incorrect password',
                  error_code: 'wrong_password',
                  refunded: true,
                  queue_position: null,
                  queue_total: 0,
                },
              ],
            })
          );
          return;
        }

        if (req.method === 'GET' && req.url === '/tasks/2001') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              task: {
                task_id: 2001,
                email: 'auth@gmail.com',
                status: 'success',
                message: 'Activation completed',
                error_code: '',
                result_url: 'https://one.google.com/offer/g3m-test',
                refunded: false,
              },
            })
          );
          return;
        }

        if (req.method === 'GET' && req.url === '/maintenance') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              maintenance: { enabled: true, reason: 'Scheduled maintenance' },
              queue: { queued: 12, subscribing: 2, updated_at: 1795140000 },
            })
          );
          return;
        }

        if (req.method === 'POST' && req.url === '/check') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              product: 'gemini_3_months',
              total_uses: 10,
              used_uses: 2,
              remaining_uses: 8,
              disabled: false,
              redeemable: true,
              refresh_complete: true,
              maintenance: { enabled: false, reason: '' },
              queue: { queued: 12, subscribing: 2, updated_at: 1795140000 },
              tasks: [
                {
                  task_id: 2001,
                  email: 'auth@gmail.com',
                  status: 'pending',
                  queue_position: 4,
                  queue_total: 12,
                  eta_min_minutes: 10,
                  eta_max_minutes: 20,
                  refunded: false,
                },
              ],
            })
          );
          return;
        }

        if (req.method === 'POST' && req.url === '/tasks/2001/cancel') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              cancelled: 1,
              remaining_uses: 8,
              task: {
                task_id: 2001,
                email: 'auth@gmail.com',
                status: 'cancelled',
                error_code: 'cancelled',
                refunded: true,
                remaining_uses: 8,
              },
            })
          );
          return;
        }

        if (req.method === 'POST' && req.url === '/tasks/2002/cancel') {
          res.writeHead(409);
          res.end(
            JSON.stringify({
              success: false,
              error_code: 'cannot_cancel_in_queue',
              message: 'Task is already in execution queue.',
            })
          );
          return;
        }

        if (req.method === 'POST' && req.url === '/cdk/replace') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              action: 'replace',
              output_count: 1,
              total_remaining: 8,
              keys: [{ cdk: 'G3M-REPLACED-7777', remaining: 8 }],
            })
          );
          return;
        }

        if (req.method === 'POST' && req.url === '/cdk/split') {
          const payload = JSON.parse(body || '{}');
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              action: 'split',
              distribution: payload.parts ? 'custom' : 'equal',
              output_count: 2,
              total_remaining: 8,
              keys: [
                { cdk: 'G3M-SPLIT-1', remaining: 4 },
                { cdk: 'G3M-SPLIT-2', remaining: 4 },
              ],
            })
          );
          return;
        }

        if (req.method === 'POST' && req.url === '/batch/check') {
          const payload = JSON.parse(body || '{}');
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              total: payload.cdks?.length || 0,
              valid: 1,
              invalid: 0,
              has_active: false,
              next_cursor: 0,
              summary: { total: 1, available: 1, refunded: 0, active: 0, used: 0, invalid: 0 },
              results: [{ line: 1, ok: true, category: 'available', remaining: 8, total: 10 }],
            })
          );
          return;
        }

        if (req.method === 'POST' && req.url === '/batch/tasks') {
          const payload = JSON.parse(body || '{}');
          res.writeHead(201);
          res.end(
            JSON.stringify({
              success: true,
              accepted: payload.entries?.length || 0,
              rejected: 0,
              total: payload.entries?.length || 0,
              tasks: (payload.entries || []).map((e, i) => ({
                line: i + 1,
                task_id: 5000 + i,
                email: e.email,
                status: 'pending',
                remaining: 0,
              })),
            })
          );
          return;
        }

        if (req.method === 'POST' && req.url === '/cdk/merge') {
          const payload = JSON.parse(body || '{}');
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              action: 'merge',
              input_count: 1 + (payload.cdks?.length || 0),
              output_count: 1,
              total_remaining: 15,
              keys: [{ cdk: 'G3M-MERGED-9999', remaining: 15 }],
            })
          );
          return;
        }

        res.writeHead(404);
        res.end(JSON.stringify({ success: false, error_code: 'not_found' }));
      });
    });

    await new Promise((resolve) => mockG3m.listen(0, resolve));
    const g3mPort = mockG3m.address().port;
    const g3mApp = createApp({
      upstreamUrl: '',
      g3mUpstreamUrl: `http://127.0.0.1:${g3mPort}`,
    });
    const g3mServer = await new Promise((resolve) => {
      const s = g3mApp.listen(0, () => resolve(s));
    });
    const port = g3mServer.address().port;

    try {
      // Verify active G3M key
      const verifyRes = await fetch(`http://127.0.0.1:${port}/api/verify-card`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ card_key: 'G3M-FIRST-1111' }),
      });
      assert.equal(verifyRes.status, 200);
      const verifyData = await verifyRes.json();
      assert.equal(verifyData.valid, true);
      assert.equal(verifyData.provider, 'g3m');
      assert.equal(verifyData.remaining_quota, '8');

      // Verify exhausted G3M key returns valid:false with quota info
      const emptyRes = await fetch(`http://127.0.0.1:${port}/api/verify-card`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ card_key: 'G3M-EMPTY-0000' }),
      });
      assert.equal(emptyRes.status, 200);
      const emptyData = await emptyRes.json();
      assert.equal(emptyData.valid, false);
      assert.equal(emptyData.total_quota, '5');

      // Queue info
      const queueRes = await fetch(`http://127.0.0.1:${port}/api/queue-activity?provider=g3m`, {
        headers: { 'X-Card-Key': 'G3M-FIRST-1111' },
      });
      const queueData = await queueRes.json();
      assert.equal(queueData.provider, 'g3m');
      assert.equal(queueData.queue.queued, 12);

      // Submit tasks (1 authenticator with 202 retry, 1 backup_code, 1 invalid duplicate backup code)
      const submitRes = await fetch(`http://127.0.0.1:${port}/api/submit-task`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          card_key: 'G3M-FIRST-1111',
          accounts: [
            {
              email: 'auth@gmail.com',
              password: 'pw1',
              verification_method: 'authenticator',
              secret_key: 'JBSWY3DPEHPK3PXP',
            },
            {
              email: 'backup@gmail.com',
              password: 'pw2',
              verification_method: 'backup_code',
              backup_code_1: '12345678',
              backup_code_2: '87654321',
            },
            {
              email: 'badbackup@gmail.com',
              password: 'pw3',
              verification_method: 'backup_code',
              backup_code_1: '12345678',
              backup_code_2: '12345678',
            },
          ],
        }),
      });
      assert.equal(submitRes.status, 200);
      const submitData = await submitRes.json();
      assert.equal(submitData.submitted.length, 2);
      assert.equal(submitData.failed.length, 1);
      assert.equal(submitData.failed[0].error_code, 'invalid_2fa');
      // 202 retry reused the exact same Idempotency-Key
      assert.equal(seenIdempotencyKeys.length, 3);
      assert.equal(seenIdempotencyKeys[0], seenIdempotencyKeys[1]);

      // List tasks fetches result_url for success task and preserves error_code
      const listRes = await fetch(`http://127.0.0.1:${port}/api/tasks-by-card`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ card_key: 'G3M-FIRST-1111', page: 1, page_size: 8 }),
      });
      const listData = await listRes.json();
      assert.equal(listData.tasks.length, 2);
      assert.equal(listData.tasks[0].result_link, 'https://one.google.com/offer/g3m-test');
      assert.equal(listData.tasks[1].error_code, 'wrong_password');
      assert.equal(listData.tasks[1].refunded, true);

      // Merge CDKs via /api/card/redeem
      const mergeRes = await fetch(`http://127.0.0.1:${port}/api/card/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          card_key: 'G3M-FIRST-1111',
          source_card_keys: ['G3M-SECOND-2222'],
        }),
      });
      assert.equal(mergeRes.status, 200);
      const mergeData = await mergeRes.json();
      assert.equal(mergeData.new_card_key, 'G3M-MERGED-9999');
      assert.equal(mergeData.remaining_quota, '15');

      // Cancel pending task succeeds and refunds 1 use
      const cancelRes = await fetch(`http://127.0.0.1:${port}/api/account/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ card_key: 'G3M-FIRST-1111', account_id: '2001' }),
      });
      assert.equal(cancelRes.status, 200);
      const cancelData = await cancelRes.json();
      assert.equal(cancelData.cancelled_count, 1);
      assert.equal(cancelData.remaining_quota, '8');

      // Cancel running task returns 409 cannot_cancel_in_queue
      const cancelBlockedRes = await fetch(`http://127.0.0.1:${port}/api/account/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ card_key: 'G3M-FIRST-1111', account_id: '2002' }),
      });
      assert.equal(cancelBlockedRes.status, 409);
      const cancelBlockedData = await cancelBlockedRes.json();
      assert.equal(cancelBlockedData.error_code, 'cannot_cancel_in_queue');

      // Maintenance & Check endpoints
      const maintRes = await fetch(`http://127.0.0.1:${port}/api/maintenance?provider=g3m`);
      assert.equal(maintRes.status, 200);
      const maintData = await maintRes.json();
      assert.equal(maintData.maintenance.enabled, true);

      const checkRes = await fetch(`http://127.0.0.1:${port}/api/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ card_key: 'G3M-FIRST-1111' }),
      });
      assert.equal(checkRes.status, 200);
      const checkData = await checkRes.json();
      assert.equal(checkData.tasks[0].eta_min_minutes, 10);
      assert.equal(checkData.tasks[0].eta_max_minutes, 20);

      // Replace & Split CDK endpoints
      const replaceRes = await fetch(`http://127.0.0.1:${port}/api/card/replace`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ card_key: 'G3M-FIRST-1111' }),
      });
      assert.equal(replaceRes.status, 200);
      const replaceData = await replaceRes.json();
      assert.equal(replaceData.new_card_key, 'G3M-REPLACED-7777');

      const splitRes = await fetch(`http://127.0.0.1:${port}/api/card/split`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ card_key: 'G3M-FIRST-1111', quantity: 2 }),
      });
      assert.equal(splitRes.status, 200);
      const splitData = await splitRes.json();
      assert.equal(splitData.output_count, 2);
      assert.equal(splitData.keys[0].cdk, 'G3M-SPLIT-1');

      // Batch check & Batch tasks endpoints
      const batchCheckRes = await fetch(`http://127.0.0.1:${port}/api/batch/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cdks: ['G3M-FIRST-1111'] }),
      });
      assert.equal(batchCheckRes.status, 200);
      const batchCheckData = await batchCheckRes.json();
      assert.equal(batchCheckData.summary.available, 1);

      const batchTasksRes = await fetch(`http://127.0.0.1:${port}/api/batch/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entries: [
            {
              cdk: 'G3M-FIRST-1111',
              email: 'batch1@gmail.com',
              password: 'pw1',
              verification_method: 'authenticator',
              secret_key: 'JBSWY3DPEHPK3PXP',
            },
          ],
        }),
      });
      assert.equal(batchTasksRes.status, 201);
      const batchTasksData = await batchTasksRes.json();
      assert.equal(batchTasksData.accepted, 1);

      // Connection failure returns 502 upstream_unavailable with cause detail
      const closedServer = http.createServer();
      await new Promise((resolve) => closedServer.listen(0, resolve));
      const deadPort = closedServer.address().port;
      await new Promise((resolve) => closedServer.close(resolve));

      const downApp = createApp({
        upstreamUrl: '',
        g3mUpstreamUrl: `http://127.0.0.1:${deadPort}`,
      });
      const downServer = await new Promise((resolve) => {
        const s = downApp.listen(0, () => resolve(s));
      });
      try {
        const downRes = await fetch(
          `http://127.0.0.1:${downServer.address().port}/api/verify-card`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ card_key: 'G3M-TEST-0000' }),
          }
        );
        assert.equal(downRes.status, 502);
        const downData = await downRes.json();
        assert.equal(downData.error_code, 'upstream_unavailable');
        assert.ok(downData.message.includes('không khả dụng'));
        assert.ok(downData.detail.includes('ECONNREFUSED'));
      } finally {
        await new Promise((resolve) => downServer.close(resolve));
      }
    } finally {
      await new Promise((resolve) => g3mServer.close(resolve));
      await new Promise((resolve) => mockG3m.close(resolve));
    }
  });

  it('streams G3M task updates over SSE via POST /batch/status and closes when terminal', async () => {
    let pollCount = 0;
    const mockG3m = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk.toString();
      });
      req.on('end', () => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'POST' && req.url === '/batch/status') {
          pollCount += 1;
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              next_cursor: 0,
              tasks: [
                {
                  task_id: 3001,
                  email: 'stream@gmail.com',
                  status: pollCount === 1 ? 'running' : 'success',
                  status_text: pollCount === 1 ? 'Running' : 'Completed',
                  error_code: '',
                  refunded: false,
                  queue_position: null,
                  queue_total: 0,
                },
              ],
            })
          );
          return;
        }
        if (req.method === 'GET' && req.url === '/tasks/3001') {
          res.writeHead(200);
          res.end(
            JSON.stringify({
              success: true,
              task: {
                task_id: 3001,
                email: 'stream@gmail.com',
                status: 'success',
                message: 'Activation completed',
                result_url: 'https://one.google.com/offer/stream-done',
              },
            })
          );
          return;
        }
        res.writeHead(404);
        res.end('{}');
      });
    });

    await new Promise((resolve) => mockG3m.listen(0, resolve));
    const g3mPort = mockG3m.address().port;
    const g3mApp = createApp({
      upstreamUrl: '',
      g3mUpstreamUrl: `http://127.0.0.1:${g3mPort}`,
      g3mOptions: { pollIntervalMs: 30 },
    });
    const g3mServer = await new Promise((resolve) => {
      const s = g3mApp.listen(0, () => resolve(s));
    });
    const port = g3mServer.address().port;

    try {
      const sseResp = await new Promise((resolve, reject) => {
        const req = http.request(
          `http://127.0.0.1:${port}/api/stream`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'text/event-stream',
              'Accept-Encoding': 'gzip',
            },
          },
          (res) => {
            let text = '';
            res.setEncoding('utf8');
            res.on('data', (chunk) => {
              text += chunk;
            });
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
          }
        );
        req.on('error', reject);
        req.end(JSON.stringify({ card_key: 'G3M-STREAM-1111', task_ids: ['3001'] }));
      });
      assert.equal(sseResp.status, 200);
      assert.equal(sseResp.headers['content-encoding'], undefined);
      const sseText = sseResp.text;
      assert.ok(sseText.includes('event: hello'));
      assert.ok(sseText.includes('"status":"running"'));
      assert.ok(sseText.includes('"status":"success"'));
      assert.ok(sseText.includes('https://one.google.com/offer/stream-done'));
    } finally {
      await new Promise((resolve) => g3mServer.close(resolve));
      await new Promise((resolve) => mockG3m.close(resolve));
    }
  });

  it('unit-tests shared backend utils and provider registry', () => {
    assert.equal(maskCardKey('PIXEL-DEMO-1234-5678'), 'PIXEL-..5678');
    assert.equal(formatQuota(5), '2.5');
    assert.equal(formatQuota(4), '2');

    const parsed = parseAccountLines(
      'a@gmail.com|pw1|12345678|87654321\nb@gmail.com----pw2----BASE32SECRET'
    );
    assert.equal(parsed.length, 2);
    assert.equal(parsed[0].verification_method, 'backup_code');
    assert.equal(parsed[0].backup_code_1, '12345678');
    assert.equal(parsed[1].verification_method, 'authenticator');
    assert.equal(parsed[1].secret_key, 'BASE32SECRET');

    const providers = [
      { name: 'g3m', matchKey: (k) => k.toUpperCase().startsWith('G3M-'), router: () => {} },
    ];
    const makeReq = (body, headerVal = '') => ({
      body,
      query: {},
      get: (h) => (h.toLowerCase() === 'x-cdk-provider' ? headerVal : ''),
    });
    assert.equal(resolveProvider(makeReq({ card_key: 'G3M-ABC' }), providers)?.name, 'g3m');
    assert.equal(resolveProvider(makeReq({ card_key: 'P3M-ABC' }), providers), null);
    assert.equal(
      resolveProvider(makeReq({ card_key: 'G3M-ABC', provider: 'legacy' }), providers),
      null
    );

    const queuedTask = normalizeTask({
      task_id: 32889,
      email: 'user@gmail.com',
      status: 'pending',
      status_text: 'Queued',
      error_code: '',
      result: '',
      refunded: false,
      queue_position: 758,
      queue_total: 1291,
      created_at: 1796379662,
      updated_at: 1796382191,
    });
    assert.equal(queuedTask.status_text, 'Đang xếp hàng');
    assert.equal(queuedTask.message, '');
    assert.equal(queuedTask.plan_name, 'Gemini 3 tháng');
    assert.equal(queuedTask.progress_steps.length, 3);
    assert.equal(queuedTask.progress_steps[0].state, 'active');
    assert.ok(queuedTask.updated_at?.startsWith('2026-'));

    const failedTask = normalizeTask({
      task_id: 31137,
      email: 'user@gmail.con',
      status: 'failed',
      status_text: 'Failed (Quota Refunded)',
      error_code: 'account_not_found',
      result: 'Google account not found; please check the email address',
      refunded: true,
    });
    assert.equal(failedTask.status_text, 'Thất bại');
    assert.equal(failedTask.progress_steps[2].state, 'failed');
    assert.equal(
      failedTask.error_message,
      'Không tìm thấy tài khoản Google; vui lòng kiểm tra lại địa chỉ email.'
    );
  });

  it('compresses JSON/static assets with gzip and sets immutable cache on hashed assets', async () => {
    const queueResp = await new Promise((resolve, reject) => {
      http
        .get(
          `${baseUrl}/api/queue-activity`,
          { headers: { 'Accept-Encoding': 'gzip' } },
          (res) => {
            res.resume();
            res.on('end', () => resolve({ status: res.statusCode, headers: res.headers }));
          }
        )
        .on('error', reject);
    });
    assert.equal(queueResp.status, 200);
    assert.equal(queueResp.headers['content-encoding'], 'gzip');

    const assetsDir = path.resolve(process.cwd(), '../client/dist/assets');
    if (fs.existsSync(assetsDir)) {
      const jsFile = fs
        .readdirSync(assetsDir)
        .find((f) => f.startsWith('index-') && f.endsWith('.js'));
      if (jsFile) {
        const assetResp = await new Promise((resolve, reject) => {
          http
            .get(
              `${baseUrl}/assets/${jsFile}`,
              { headers: { 'Accept-Encoding': 'gzip' } },
              (res) => {
                res.resume();
                res.on('end', () => resolve({ status: res.statusCode, headers: res.headers }));
              }
            )
            .on('error', reject);
        });
        assert.equal(assetResp.status, 200);
        assert.equal(assetResp.headers['content-encoding'], 'gzip');
        assert.equal(
          assetResp.headers['cache-control'],
          'public, max-age=31536000, immutable'
        );
      }
    }
  });
});
