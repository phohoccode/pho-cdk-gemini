import { maskCardKey } from '../../utils/cardFormat.js';
import { normalizeStatusTextVi, translateG3mMessageVi } from './messages.js';

export const TERMINAL_STATUSES = new Set(['success', 'failed', 'cancelled']);

export function buildG3mProgressSteps(status) {
  const key = String(status || 'pending').toLowerCase();
  if (key === 'running' || key === 'processing' || key === 'subscribing') {
    return [
      { key: 'queued', label: 'Đã xếp hàng', state: 'done' },
      { key: 'processing', label: 'Đang xử lý', state: 'active' },
      { key: 'completed', label: 'Hoàn tất', state: 'pending' },
    ];
  }
  if (key === 'success' || key === 'done' || key === 'completed') {
    return [
      { key: 'queued', label: 'Đã xếp hàng', state: 'done' },
      { key: 'processing', label: 'Đang xử lý', state: 'done' },
      { key: 'completed', label: 'Hoàn tất', state: 'done' },
    ];
  }
  if (key === 'failed') {
    return [
      { key: 'queued', label: 'Đã xếp hàng', state: 'done' },
      { key: 'processing', label: 'Đang xử lý', state: 'done' },
      { key: 'step_failed', label: 'Thất bại', state: 'failed' },
    ];
  }
  if (key === 'cancelled' || key === 'canceled') {
    return [
      { key: 'queued', label: 'Đã xếp hàng', state: 'done' },
      { key: 'processing', label: 'Đang xử lý', state: 'cancelled' },
      { key: 'step_cancelled', label: 'Đã huỷ', state: 'cancelled' },
    ];
  }
  return [
    { key: 'queued', label: 'Đã xếp hàng', state: 'active' },
    { key: 'processing', label: 'Đang xử lý', state: 'pending' },
    { key: 'completed', label: 'Hoàn tất', state: 'pending' },
  ];
}

function toIsoTimestamp(value) {
  if (!value) return undefined;
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  const ms = num < 1e12 ? num * 1000 : num;
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function normalizeTask(raw, detail = null) {
  const status = String(raw?.status || 'pending').toLowerCase();
  const errorCode = String(detail?.error_code || raw?.error_code || '');
  const refunded = Boolean(raw?.refunded);
  const rawResult = String(detail?.result || raw?.result || '').trim();
  const rawMessage = String(detail?.message || raw?.message || rawResult || '').trim();
  const rawStatusText = String(raw?.status_text || '').trim();
  const offerCode = String(detail?.offer_code ?? raw?.offer_code ?? '').trim();
  const resultUrl = String(
    detail?.result_url ??
      raw?.result_url ??
      raw?.result_link ??
      (offerCode.startsWith('http') ? offerCode : '')
  );

  const statusTextVi = normalizeStatusTextVi(status, rawStatusText);
  const detailSource =
    rawMessage || (status !== 'pending' && status !== 'queued' ? rawStatusText : '');
  const translatedMessage = translateG3mMessageVi(
    status === 'failed' ? errorCode : '',
    detailSource,
    { status, refunded }
  );

  const isRedundantWithBadge =
    status !== 'failed' &&
    translatedMessage.toLowerCase() === statusTextVi.toLowerCase();

  const message = isRedundantWithBadge ? '' : translatedMessage;
  const errorMessage =
    status === 'failed'
      ? translateG3mMessageVi(errorCode, rawMessage || rawStatusText, {
          status,
          refunded,
        })
      : '';

  return {
    task_id: String(raw?.task_id ?? ''),
    account_id: String(raw?.task_id ?? ''),
    email: String(raw?.email || ''),
    plan_name: 'Gemini 3 tháng',
    status,
    status_text: statusTextVi,
    progress_steps: buildG3mProgressSteps(status),
    error_code: errorCode,
    message,
    error_message: errorMessage,
    result_link: resultUrl,
    refunded,
    charged_units: refunded ? 0 : 2,
    refunded_units: refunded ? 2 : 0,
    queue_position: raw?.queue_position ?? null,
    queue_total: raw?.queue_total ?? null,
    eta_min_minutes: raw?.eta_min_minutes ?? null,
    eta_max_minutes: raw?.eta_max_minutes ?? null,
    created_at: toIsoTimestamp(raw?.created_at),
    updated_at: toIsoTimestamp(raw?.updated_at),
  };
}

export function normalizeBalanceResponse(cardKey, data) {
  const total = Number(data?.total_uses ?? data?.total ?? 0);
  const remaining = Number(data?.remaining_uses ?? data?.remaining ?? 0);
  return {
    valid: remaining > 0,
    is_active: data?.disabled !== true,
    disabled: Boolean(data?.disabled),
    ...(data?.redeemable !== undefined ? { redeemable: Boolean(data.redeemable) } : {}),
    provider: 'g3m',
    product: data?.product || data?.product_code || 'gemini_3_months',
    masked_key: maskCardKey(cardKey),
    remaining_quota: String(remaining),
    total_quota: String(total),
    remaining_quota_units: remaining * 2,
    total_quota_units: total * 2,
    used_uses: Number(data?.used_uses ?? data?.used ?? Math.max(0, total - remaining)),
    maintenance: data?.maintenance || null,
    queue: data?.queue || null,
    ...(remaining === 0 ? { message: 'Thẻ đã hết lượt' } : {}),
  };
}

export function buildErrorPayload(status, data, fallbackMessage) {
  const errorCode =
    data?.error_code ||
    (status === 503
      ? 'maintenance'
      : status === 429
      ? 'rate_limited'
      : status === 401
      ? 'invalid_cdk'
      : status === 403
      ? 'disabled_cdk'
      : 'upstream_error');
  const rawMessage = data?.reason || data?.message || data?.detail || fallbackMessage;
  const localized = translateG3mMessageVi(errorCode, rawMessage);
  return {
    success: false,
    valid: false,
    error_code: errorCode,
    message: localized,
    detail: localized,
    ...(data?.reason !== undefined ? { reason: data.reason } : {}),
    ...(data?.retry_after !== undefined ? { retry_after: data.retry_after } : {}),
  };
}
