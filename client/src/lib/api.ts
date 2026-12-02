export interface CardInfo {
  valid: boolean;
  is_active: boolean;
  is_used_up?: boolean;
  message?: string;
  masked_key: string;
  remaining_quota: string;
  total_quota: string;
  remaining_quota_units: number;
  total_quota_units: number;
}

export interface ServicePlan {
  id: string | number;
  name: string;
  description?: string;
  subscribe_units?: number;
  link_units?: number;
  subscribe_quota?: string;
  link_quota?: string;
  server_mode_text?: string;
  is_active?: boolean;
}

export interface ServiceSettings {
  service_online: boolean;
  maintenance_mode: boolean;
  enable_link_only: boolean;
  enable_subscribe: boolean;
  announcement_enabled: boolean;
  announcement_text: string;
}

export interface TaskProgressStep {
  key?: string;
  label: string;
  state: 'done' | 'active' | 'pending' | 'failed' | 'cancelled' | string;
}

export interface TaskItem {
  task_id: string;
  account_id?: string;
  email?: string;
  account?: string;
  plan_name?: string;
  service_type?: 'link_only' | 'subscribe';
  status: string;
  status_text?: string;
  progress_step?: string;
  progress_message?: string;
  progress_steps?: TaskProgressStep[];
  queue_position?: number;
  result_link?: string;
  message?: string;
  error_message?: string;
  created_at?: string;
}

export interface QueueActivityData {
  total: number;
  max: number;
  interval_minutes: number;
  cells: Array<{
    start_ms: number;
    end_ms: number;
    count: number;
  }>;
}

export function maskCardKey(key: string): string {
  const clean = key.trim();
  if (clean.length <= 10) return clean;
  return `${clean.slice(0, 6)}..${clean.slice(-4)}`;
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data.detail || data.message || `Request failed (${res.status})`
    );
  }
  return data as T;
}

export const api = {
  verifyCard: async (card_key: string): Promise<CardInfo> => {
    const data = await requestJson<Partial<CardInfo> & { detail?: string; message?: string }>(
      '/api/verify-card',
      {
        method: 'POST',
        body: JSON.stringify({ card_key }),
      }
    );
    const hasQuotaInfo = data.total_quota !== undefined && data.is_active !== false;
    if (!data.valid && !hasQuotaInfo) {
      throw new Error(data.detail || data.message || 'Invalid card key.');
    }
    return {
      valid: Boolean(data.valid),
      is_active: data.is_active !== false,
      is_used_up: !data.valid && hasQuotaInfo,
      message: data.message,
      masked_key: data.masked_key || maskCardKey(card_key),
      remaining_quota: String(data.remaining_quota ?? '0'),
      total_quota: String(data.total_quota ?? '0'),
      remaining_quota_units: Number(data.remaining_quota_units ?? 0),
      total_quota_units: Number(data.total_quota_units ?? 0),
    };
  },

  getSettings: async (): Promise<ServiceSettings> => {
    const raw = await requestJson<Record<string, unknown>>('/api/settings');
    const s = ((raw.settings as Record<string, unknown>) || raw) as Record<string, unknown>;
    return {
      service_online: true,
      maintenance_mode: Boolean(s.maintenance_mode),
      enable_link_only: Boolean(s.enable_link_only),
      enable_subscribe: s.enable_subscribe !== false,
      announcement_enabled: Boolean(s.announcement_enabled),
      announcement_text: String(s.announcement_text || ''),
    };
  },

  getPlans: async (): Promise<{ plans: ServicePlan[] }> => {
    const raw = await requestJson<{ plans?: ServicePlan[] }>('/api/plans');
    const list = Array.isArray(raw.plans) ? raw.plans : [];
    return {
      plans: list.filter((p) => p.is_active !== false),
    };
  },

  getQueueActivity: async (): Promise<QueueActivityData> => {
    const raw = await requestJson<{
      buckets?: Record<string, number>;
      total?: number;
      maximum?: number;
      max?: number;
      cells?: Array<{ start_ms: number; end_ms: number; count: number }>;
    }>('/api/queue-activity');

    if (Array.isArray(raw.cells) && raw.cells.length > 0) {
      return {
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
      keys.length > 0
        ? keys[keys.length - 1]
        : Math.floor(Date.now() / bucketMs) * bucketMs;

    const cells: Array<{ start_ms: number; end_ms: number; count: number }> = [];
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
      total: Number(raw.total ?? cells.reduce((s, c) => s + c.count, 0)),
      max,
      interval_minutes: 5,
      cells,
    };
  },

  submitTasks: (payload: {
    card_key: string;
    service_type: 'link_only' | 'subscribe';
    plan_id?: string | number;
    accounts_text: string;
  }) =>
    requestJson<{
      success: boolean;
      message?: string;
      detail?: string;
      submitted?: Array<{ task_id: string; email?: string; status?: string }>;
      failed?: Array<{ email?: string; reason?: string; message?: string }>;
      total_charged_units?: number;
    }>('/api/submit-task', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listTasks: async (card_key: string, page = 1, account_query = '', page_size = 8) => {
    const raw = await requestJson<{
      success?: boolean;
      tasks?: TaskItem[];
      total?: number;
      page?: number;
      page_size?: number;
    }>('/api/tasks-by-card', {
      method: 'POST',
      body: JSON.stringify({ card_key, account_query, page, page_size }),
    });

    const tasks = Array.isArray(raw.tasks) ? raw.tasks : [];
    const total = Number(raw.total ?? tasks.length);
    const totalPages = Math.max(1, Math.ceil(total / page_size));
    return {
      tasks,
      pagination: {
        page: Number(raw.page ?? page),
        limit: page_size,
        total,
        total_pages: totalPages,
      },
    };
  },

  exportByCard: (card_key: string, account_query = '') =>
    requestJson<{
      success: boolean;
      accounts?: Array<{
        task_id?: string;
        email?: string;
        status?: string;
        result_link?: string;
      }>;
    }>('/api/tasks/export-by-card', {
      method: 'POST',
      body: JSON.stringify({ card_key, account_query }),
    }),

  cancelAccount: (card_key: string, account_id: string) =>
    requestJson<{
      success: boolean;
      message?: string;
      refunded_units?: number;
    }>('/api/account/cancel', {
      method: 'POST',
      body: JSON.stringify({ card_key, account_id }),
    }),

  redeemCard: (card_key: string, source_card_key: string) =>
    requestJson<{
      success: boolean;
      message?: string;
      transferred_quota?: string;
      remaining_quota?: string;
      total_quota?: string;
      remaining_quota_units?: number;
      total_quota_units?: number;
    }>('/api/card/redeem', {
      method: 'POST',
      body: JSON.stringify({ card_key, source_card_key }),
    }),

  getTelegramBot: () =>
    requestJson<{ available?: boolean; username?: string }>('/api/telegram-bot'),
};
