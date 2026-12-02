import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = path.resolve(__dirname, '../data/db.json');

export function getDbPath() {
  return process.env.DB_PATH ? path.resolve(process.env.DB_PATH) : DEFAULT_DB_PATH;
}

export function formatQuota(units) {
  const value = Math.max(0, Number(units) || 0) / 2;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function buildSeedQueueHistory() {
  const now = Date.now();
  const bucketMs = 5 * 60 * 1000;
  const currentBucketStart = Math.floor(now / bucketMs) * bucketMs;
  const seedCounts = [
    2, 5, 3, 8, 12, 6, 4, 9, 14, 11, 7, 3,
    6, 10, 15, 18, 9, 5, 11, 13, 8, 6, 10, 4,
  ];
  const history = {};
  for (let i = 0; i < 24; i++) {
    const ts = currentBucketStart - (23 - i) * bucketMs;
    history[String(ts)] = seedCounts[i];
  }
  return history;
}

function createSeedData() {
  return {
    cards: [
      {
        card_key: 'PIXEL-DEMO-1234-5678',
        is_active: true,
        remaining_quota_units: 20,
        total_quota_units: 40,
        telegram_chat_id: '',
        created_at: new Date().toISOString(),
      },
      {
        card_key: 'PIXEL-VIP9-AAAA-BBBB',
        is_active: true,
        remaining_quota_units: 100,
        total_quota_units: 100,
        telegram_chat_id: '',
        created_at: new Date().toISOString(),
      },
      {
        card_key: 'PIXEL-RECH-1111-2222',
        is_active: true,
        remaining_quota_units: 10,
        total_quota_units: 10,
        telegram_chat_id: '',
        created_at: new Date().toISOString(),
      },
      {
        card_key: 'PIXEL-USED-0000-0000',
        is_active: true,
        remaining_quota_units: 0,
        total_quota_units: 20,
        telegram_chat_id: '',
        created_at: new Date().toISOString(),
      },
    ],
    plans: [
      {
        id: 1,
        name: 'Google One AI Pro (2TB)',
        description: 'Trích xuất liên kết ưu đãi hoặc tự động đăng ký gói Google One AI Pro.',
        subscribe_units: 2,
        link_units: 1,
        subscribe_quota: '1',
        link_quota: '0.5',
        is_active: true,
      },
      {
        id: 2,
        name: 'Google One Student Trial',
        description: 'Gói ưu đãi sinh viên, hỗ trợ tách link và thanh toán nhanh.',
        subscribe_units: 2,
        link_units: 1,
        subscribe_quota: '1',
        link_quota: '0.5',
        is_active: true,
      },
    ],
    settings: {
      enable_link_only: true,
      enable_subscribe: true,
      announcement_enabled: true,
      announcement_text: 'Hệ thống Pho CDK đang hoạt động ổn định. Vui lòng đọc kỹ Hướng dẫn trước khi gửi task.',
      maintenance_mode: false,
    },
    tasks: [],
    queue_buckets: buildSeedQueueHistory(),
  };
}

class JsonStore {
  constructor() {
    this.data = null;
    this.loadedPath = null;
  }

  ensureLoaded() {
    const dbPath = getDbPath();
    if (this.data && this.loadedPath === dbPath) {
      return this.data;
    }
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(dbPath)) {
      this.data = createSeedData();
      this.loadedPath = dbPath;
      this.save();
    } else {
      const raw = fs.readFileSync(dbPath, 'utf-8');
      this.data = JSON.parse(raw);
      this.loadedPath = dbPath;
    }
    return this.data;
  }

  save() {
    const dbPath = getDbPath();
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(dbPath, JSON.stringify(this.data, null, 2), 'utf-8');
  }

  resetForTest() {
    this.data = createSeedData();
    this.loadedPath = getDbPath();
    this.save();
    return this.data;
  }

  findCard(cardKey) {
    const db = this.ensureLoaded();
    const normalized = String(cardKey || '').trim().toUpperCase();
    return db.cards.find((c) => c.card_key.toUpperCase() === normalized) || null;
  }

  recordQueueCompletion(timestampMs = Date.now()) {
    const db = this.ensureLoaded();
    const bucketMs = 5 * 60 * 1000;
    const bucketKey = String(Math.floor(timestampMs / bucketMs) * bucketMs);
    db.queue_buckets[bucketKey] = (db.queue_buckets[bucketKey] || 0) + 1;

    // Prune buckets older than 3 hours
    const cutoff = timestampMs - 3 * 60 * 60 * 1000;
    for (const key of Object.keys(db.queue_buckets)) {
      if (Number(key) < cutoff) {
        delete db.queue_buckets[key];
      }
    }
    this.save();
  }

  getQueueActivity() {
    const db = this.ensureLoaded();
    const now = Date.now();
    const bucketMs = 5 * 60 * 1000;
    const currentBucketStart = Math.floor(now / bucketMs) * bucketMs;
    const cells = [];
    let total = 0;

    for (let i = 0; i < 24; i++) {
      const startMs = currentBucketStart - (23 - i) * bucketMs;
      const endMs = startMs + bucketMs;
      const count = db.queue_buckets[String(startMs)] || 0;
      total += count;
      cells.push({
        start_ms: startMs,
        end_ms: endMs,
        count,
      });
    }

    const maxCount = cells.reduce((max, c) => Math.max(max, c.count), 0);
    const buckets = {};
    for (const c of cells) {
      buckets[String(c.start_ms)] = c.count;
    }
    return {
      buckets,
      total,
      maximum: maxCount,
      max: maxCount,
      interval_minutes: 5,
      updated_at: now,
      cells,
    };
  }
}

export const store = new JsonStore();
