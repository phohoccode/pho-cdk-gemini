import type {
  CdkProvider,
  G3mMaintenanceState,
  G3mQueueSnapshot,
  QueueActivityCell,
  QueueActivityData,
} from '../types/cdk.ts';

export interface RawQueueActivityResponse {
  provider?: CdkProvider;
  maintenance?: G3mMaintenanceState | null;
  queue?: G3mQueueSnapshot;
  buckets?: Record<string, number>;
  total?: number;
  maximum?: number;
  max?: number;
  cells?: QueueActivityCell[];
}

export function normalizeQueueActivityResponse(
  raw: RawQueueActivityResponse,
  resolvedProvider: CdkProvider,
  nowMs = Date.now()
): QueueActivityData {
  if (resolvedProvider === 'g3m' || raw.provider === 'g3m') {
    return {
      provider: 'g3m',
      total: Number(raw.queue?.queued ?? 0),
      max: Number(raw.queue?.subscribing ?? 0),
      interval_minutes: 5,
      cells: [],
      maintenance: raw.maintenance ?? null,
      queue: raw.queue || {
        queued: 0,
        subscribing: 0,
        updated_at: Math.floor(nowMs / 1000),
      },
    };
  }

  if (Array.isArray(raw.cells) && raw.cells.length > 0) {
    return {
      provider: 'legacy',
      total: Number(raw.total ?? 0),
      max: Number(raw.maximum ?? raw.max ?? 0),
      interval_minutes: 5,
      cells: raw.cells,
    };
  }

  const buckets = raw.buckets || {};
  const bucketMs = 5 * 60 * 1000;
  const keys = Object.keys(buckets)
    .map((k) => Number(k))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b);

  const anchorEnd =
    keys.length > 0 ? keys[keys.length - 1] : Math.floor(nowMs / bucketMs) * bucketMs;

  const cells: QueueActivityCell[] = [];
  for (let i = 0; i < 24; i++) {
    const startMs = anchorEnd - (23 - i) * bucketMs;
    cells.push({
      start_ms: startMs,
      end_ms: startMs + bucketMs,
      count: Number(buckets[String(startMs)] || 0),
    });
  }

  const max = Number(
    raw.maximum ?? raw.max ?? cells.reduce((m, c) => Math.max(m, c.count), 0)
  );
  return {
    provider: 'legacy',
    total: Number(raw.total ?? cells.reduce((s, c) => s + c.count, 0)),
    max,
    interval_minutes: 5,
    cells,
  };
}
