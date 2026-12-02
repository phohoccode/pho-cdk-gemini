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
});
