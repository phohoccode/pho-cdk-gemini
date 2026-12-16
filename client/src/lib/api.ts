import type {
  CardInfo,
  CdkProvider,
  G3mBatchCheckResponse,
  G3mBatchTaskEntry,
  G3mMaintenanceState,
  G3mQueueSnapshot,
  G3mReplaceResponse,
  G3mSplitResponse,
  QueueActivityData,
  ServicePlan,
  ServiceSettings,
  SubmitAccountPayload,
  TaskItem,
} from '../types/cdk.ts';
import {
  ApiError,
  detectCdkProvider,
  maskCardKey,
  normalizeCardKeyInput,
  requestJson,
} from './http.ts';
import {
  normalizeQueueActivityResponse,
  type RawQueueActivityResponse,
} from './queueUtils.ts';

export type {
  AccountRow,
  CardInfo,
  CardSelection,
  CdkProvider,
  G3mBatchCheckResponse,
  G3mBatchCheckResultItem,
  G3mBatchTaskEntry,
  G3mMaintenanceState,
  G3mQueueSnapshot,
  G3mReplaceResponse,
  G3mSplitKeyItem,
  G3mSplitResponse,
  QueueActivityCell,
  QueueActivityData,
  SavedCardEntry,
  ServicePlan,
  ServiceSettings,
  SubmitAccountPayload,
  TaskItem,
  TaskProgressStep,
  TaskStatusFilter,
  VerificationMethod,
  WorkspaceTab,
} from '../types/cdk.ts';

export { ApiError, detectCdkProvider, maskCardKey, normalizeCardKeyInput };

export const api = {
  verifyCard: async (card_key: string): Promise<CardInfo> => {
    const provider = detectCdkProvider(card_key);
    const data = await requestJson<Partial<CardInfo> & { detail?: string; message?: string }>(
      '/api/verify-card',
      {
        method: 'POST',
        body: JSON.stringify({ card_key, provider }),
      }
    );
    const hasQuotaInfo = data.total_quota !== undefined && data.is_active !== false;
    if (!data.valid && !hasQuotaInfo) {
      throw new Error(data.detail || data.message || 'Invalid card key.');
    }
    return {
      valid: Boolean(data.valid),
      is_active: data.is_active !== false,
      disabled: Boolean(data.disabled),
      ...(data.redeemable !== undefined ? { redeemable: Boolean(data.redeemable) } : {}),
      is_used_up: !data.valid && hasQuotaInfo,
      provider: data.provider || provider,
      product: data.product,
      maintenance: data.maintenance ?? null,
      queue: data.queue ?? null,
      message: data.message,
      masked_key: data.masked_key || maskCardKey(card_key),
      remaining_quota: String(data.remaining_quota ?? '0'),
      total_quota: String(data.total_quota ?? '0'),
      remaining_quota_units: Number(data.remaining_quota_units ?? 0),
      total_quota_units: Number(data.total_quota_units ?? 0),
    };
  },

  getG3mMaintenance: () =>
    requestJson<{
      success: boolean;
      provider: CdkProvider;
      maintenance: G3mMaintenanceState;
      queue: G3mQueueSnapshot;
    }>('/api/maintenance?provider=g3m'),

  checkG3mCard: (card_key: string, refresh = true) =>
    requestJson<
      CardInfo & {
        success: boolean;
        refresh_complete: boolean;
        tasks: TaskItem[];
      }
    >('/api/check', {
      method: 'POST',
      body: JSON.stringify({ card_key, provider: 'g3m', refresh }),
    }),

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

  getQueueActivity: async (
    cardKey?: string,
    provider?: CdkProvider,
    signal?: AbortSignal
  ): Promise<QueueActivityData> => {
    const resolvedProvider =
      provider || (cardKey ? detectCdkProvider(cardKey) : 'legacy');
    const url =
      resolvedProvider === 'g3m'
        ? '/api/queue-activity?provider=g3m'
        : '/api/queue-activity';
    const raw = await requestJson<RawQueueActivityResponse>(url, {
      headers: cardKey
        ? { 'X-Card-Key': cardKey, 'X-CDK-Provider': resolvedProvider }
        : {},
      signal,
    });
    return normalizeQueueActivityResponse(raw, resolvedProvider);
  },

  submitTasks: (payload: {
    card_key: string;
    provider?: CdkProvider;
    service_type: 'link_only' | 'subscribe';
    plan_id?: string | number;
    accounts_text?: string;
    accounts?: SubmitAccountPayload[];
  }) =>
    requestJson<{
      success: boolean;
      provider?: CdkProvider;
      message?: string;
      detail?: string;
      submitted?: Array<{
        task_id: string;
        email?: string;
        status?: string;
        duplicate?: boolean;
      }>;
      failed?: Array<{
        email?: string;
        error_code?: string;
        reason?: string;
        message?: string;
      }>;
      total_charged_units?: number;
    }>('/api/submit-task', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        provider: payload.provider || detectCdkProvider(payload.card_key),
      }),
    }),

  listTasks: async (
    card_key: string,
    page = 1,
    account_query = '',
    page_size = 8,
    provider?: CdkProvider,
    signal?: AbortSignal
  ) => {
    const resolvedProvider = provider || detectCdkProvider(card_key);
    const raw = await requestJson<{
      success?: boolean;
      tasks?: TaskItem[];
      total?: number;
      page?: number;
      page_size?: number;
    }>('/api/tasks-by-card', {
      method: 'POST',
      body: JSON.stringify({
        card_key,
        provider: resolvedProvider,
        account_query,
        page,
        page_size,
      }),
      signal,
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

  exportByCard: (card_key: string, account_query = '', provider?: CdkProvider) =>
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
      body: JSON.stringify({
        card_key,
        provider: provider || detectCdkProvider(card_key),
        account_query,
      }),
    }),

  cancelAccount: (card_key: string, account_id: string, provider?: CdkProvider) =>
    requestJson<{
      success: boolean;
      message?: string;
      refunded_units?: number;
    }>('/api/account/cancel', {
      method: 'POST',
      body: JSON.stringify({
        card_key,
        provider: provider || detectCdkProvider(card_key),
        account_id,
      }),
    }),

  redeemCard: (
    card_key: string,
    source_card_key: string,
    options?: { provider?: CdkProvider; source_card_keys?: string[] }
  ) =>
    requestJson<{
      success: boolean;
      provider?: CdkProvider;
      action?: string;
      new_card_key?: string;
      masked_key?: string;
      message?: string;
      transferred_quota?: string;
      remaining_quota?: string;
      total_quota?: string;
      remaining_quota_units?: number;
      total_quota_units?: number;
    }>('/api/card/redeem', {
      method: 'POST',
      body: JSON.stringify({
        card_key,
        provider: options?.provider || detectCdkProvider(card_key),
        source_card_key,
        ...(options?.source_card_keys ? { source_card_keys: options.source_card_keys } : {}),
      }),
    }),

  replaceG3mCard: (card_key: string) =>
    requestJson<G3mReplaceResponse>('/api/card/replace', {
      method: 'POST',
      body: JSON.stringify({ card_key, provider: 'g3m' }),
    }),

  splitG3mCard: (
    card_key: string,
    payload: { quantity: number } | { parts: number[] }
  ) =>
    requestJson<G3mSplitResponse>('/api/card/split', {
      method: 'POST',
      body: JSON.stringify({ card_key, provider: 'g3m', ...payload }),
    }),

  batchCheckG3mCards: (cdks: string[], cursor = 0) =>
    requestJson<G3mBatchCheckResponse>('/api/batch/check', {
      method: 'POST',
      body: JSON.stringify({ provider: 'g3m', cdks, cursor }),
    }),

  submitG3mBatchTasks: (entries: G3mBatchTaskEntry[]) =>
    requestJson<{
      success: boolean;
      accepted: number;
      rejected: number;
      total: number;
      tasks: Array<{
        line: number;
        task_id: number | string;
        email: string;
        status: string;
        remaining: number;
      }>;
    }>('/api/batch/tasks', {
      method: 'POST',
      body: JSON.stringify({ provider: 'g3m', entries }),
    }),
};
