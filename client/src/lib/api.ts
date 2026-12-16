import type {
  CardInfo,
  CdkProvider,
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

export type {
  AccountRow,
  CardInfo,
  CardSelection,
  CardTaskStats,
  CdkProvider,
  G3mMaintenanceState,
  G3mQueueSnapshot,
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
    const data = await requestJson<
      Partial<CardInfo> & { detail?: string; message?: string; error_code?: string }
    >(
      '/api/verify-card',
      {
        method: 'POST',
        body: JSON.stringify({ card_key, provider }),
      }
    );
    const hasQuotaInfo = data.total_quota !== undefined && data.is_active !== false;
    if (!data.valid && !hasQuotaInfo) {
      throw new ApiError(
        data.message || data.detail || 'Invalid card key.',
        data.error_code || 'invalid_cdk'
      );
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
    page_size = 50,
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
};
