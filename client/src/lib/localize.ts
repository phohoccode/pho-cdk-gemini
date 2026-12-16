import type { Language } from '../i18n/translations.ts';
import {
  ERROR_CODE_LABELS,
  MESSAGE_TRANSLATIONS,
  STATUS_LABELS,
  STEP_LABELS,
  VI_STATUS_TEXT_TO_KEY,
  VI_STEP_LABEL_TO_KEY,
} from '../i18n/upstreamMaps.ts';
import type { TaskItem, TaskProgressStep } from '../types/cdk.ts';

/** Returns a localized badge label for a task status across VI and EN. */
export function localizeStatusText(
  task: Pick<TaskItem, 'status' | 'status_text'>,
  lang: Language
): string {
  const statusKey = (task.status || '').trim().toLowerCase();
  const mappedByStatus = STATUS_LABELS[statusKey];
  if (mappedByStatus) {
    return mappedByStatus[lang];
  }

  const normalizedRaw = (task.status_text || '').trim().toLowerCase();
  const inferredKey = VI_STATUS_TEXT_TO_KEY[normalizedRaw];
  if (inferredKey && STATUS_LABELS[inferredKey]) {
    return STATUS_LABELS[inferredKey][lang];
  }

  return task.status_text || task.status;
}

/** Returns a localized label for one step in the 11-step task pipeline. */
export function localizeStepLabel(
  step: Pick<TaskProgressStep, 'key' | 'label'>,
  lang: Language
): string {
  const rawKey = (step.key || '').trim().toLowerCase();
  if (rawKey && STEP_LABELS[rawKey]) {
    return STEP_LABELS[rawKey][lang];
  }

  const rawLabel = (step.label || '').trim();
  const inferredKey = VI_STEP_LABEL_TO_KEY[rawLabel.toLowerCase()];
  if (inferredKey && STEP_LABELS[inferredKey]) {
    return STEP_LABELS[inferredKey][lang];
  }

  return rawLabel;
}

/** Localizes upstream plan names such as "Giao thức thiết bị Xiaomi thật - 3 tháng". */
export function localizePlanName(name: string, lang: Language): string {
  if (!name) return name;

  let out = name.trim();
  if (lang === 'vi') {
    out = out.replace(/Giao thức thiết bị Xiaomi thật/gi, 'Xiaomi máy thật');
    out = out.replace(/^Gemini\s+3\s+Months$/i, 'Gemini 3 tháng');
    return out;
  }

  out = out.replace(/^Gemini\s+3\s+tháng$/i, 'Gemini 3 Months');

  out = out.replace(
    /(?:Giao thức thiết bị Xiaomi thật|Xiaomi máy thật)\s*-\s*(\d+)\s*tháng/gi,
    (_, months: string) =>
      `Real Xiaomi Device - ${months} ${Number(months) === 1 ? 'Month' : 'Months'}`
  );
  out = out.replace(
    /(?:Giao thức thiết bị Xiaomi thật|Xiaomi máy thật)/gi,
    'Real Xiaomi Device'
  );
  out = out.replace(
    /Giao thức\s*(\d+)\s*tháng/gi,
    (_, months: string) => `${months}-Month Protocol`
  );
  return out;
}

/** Translates well-known upstream status/error messages between VI and EN. */
export function localizeUpstreamMessage(
  message: string | undefined,
  lang: Language
): string {
  const clean = (message || '').trim();
  if (!clean) return '';

  const exact = MESSAGE_TRANSLATIONS.find(
    (entry) =>
      entry.vi.toLowerCase() === clean.toLowerCase() ||
      entry.en.toLowerCase() === clean.toLowerCase()
  );
  if (exact) {
    return exact[lang];
  }

  if (lang === 'en') {
    const totalMatch = clean.match(/^Tổng cộng\s+(\d+)\s+nhiệm vụ$/i);
    if (totalMatch) {
      return `Total ${totalMatch[1]} task(s)`;
    }
    const refundedViMatch = clean.match(/^(.*?)\s*\(Đã hoàn lại lượt\)$/i);
    if (refundedViMatch) {
      const inner = localizeUpstreamMessage(refundedViMatch[1], 'en');
      return `${inner} (Quota Refunded)`;
    }
  } else {
    const refundedEnMatch = clean.match(/^(.*?)\s*\(Quota Refunded\)$/i);
    if (refundedEnMatch) {
      const inner = localizeUpstreamMessage(refundedEnMatch[1], 'vi');
      return `${inner} (Đã hoàn lại lượt)`;
    }
  }

  const retryMatch = clean.match(/retry after\s+(\d+)\s*s/i);
  if (retryMatch && /rate limit/i.test(clean)) {
    return lang === 'vi'
      ? `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${retryMatch[1]} giây.`
      : `Too many requests. Please try again in ${retryMatch[1]}s.`;
  }

  // Sanitize raw technical / HTTP / network / English upstream errors into user-friendly text
  if (
    /upstream.*error|proxy error|econnrefused|enotfound|failed to fetch|networkerror|load failed/i.test(
      clean
    )
  ) {
    return ERROR_CODE_LABELS.upstream_unavailable[lang];
  }

  const httpMatch = clean.match(/^request failed\s*\((\d{3})\)$/i);
  if (httpMatch) {
    const status = Number(httpMatch[1]);
    if (status === 401) return ERROR_CODE_LABELS.invalid_cdk[lang];
    if (status === 403) return ERROR_CODE_LABELS.disabled_cdk[lang];
    if (status === 404) return ERROR_CODE_LABELS.service_unavailable[lang];
    if (status === 429) return ERROR_CODE_LABELS.rate_limited[lang];
    if (status === 502) return ERROR_CODE_LABELS.upstream_unavailable[lang];
    if (status === 503) return ERROR_CODE_LABELS.maintenance[lang];
    if (status === 504) return ERROR_CODE_LABELS.timeout[lang];
    if (status >= 500) return ERROR_CODE_LABELS.server_error[lang];
    return ERROR_CODE_LABELS.invalid_request[lang];
  }

  if (/^(not found|cannot (get|post|put|delete))/i.test(clean)) {
    return ERROR_CODE_LABELS.service_unavailable[lang];
  }
  if (/^(internal server error|bad gateway)$/i.test(clean)) {
    return ERROR_CODE_LABELS.upstream_unavailable[lang];
  }
  if (/^service unavailable$/i.test(clean)) {
    return ERROR_CODE_LABELS.maintenance[lang];
  }
  if (/invalid card key|card key not found|invalid.*cdk|unknown cdk/i.test(clean)) {
    return ERROR_CODE_LABELS.invalid_cdk[lang];
  }
  if (/card_key is required/i.test(clean)) {
    return lang === 'vi'
      ? 'Vui lòng nhập mã thẻ trước khi tiếp tục.'
      : 'Please enter a card key to continue.';
  }
  if (/at least one account is required/i.test(clean)) {
    return lang === 'vi'
      ? 'Vui lòng nhập ít nhất 1 tài khoản.'
      : 'Please enter at least one account.';
  }
  if (/account not found|couldn.?t find your google account/i.test(clean)) {
    return ERROR_CODE_LABELS.account_not_found[lang];
  }
  if (/incorrect password|wrong password/i.test(clean)) {
    return ERROR_CODE_LABELS.wrong_password[lang];
  }
  if (/payment profile/i.test(clean)) {
    return ERROR_CODE_LABELS.payment_profile_exists[lang];
  }
  if (/family group/i.test(clean)) {
    return ERROR_CODE_LABELS.family_group_exists[lang];
  }
  if (/already active|already subscribed/i.test(clean)) {
    return ERROR_CODE_LABELS.google_one_already_active[lang];
  }
  if (/not eligible|ineligible/i.test(clean)) {
    return ERROR_CODE_LABELS.not_eligible[lang];
  }
  if (/captcha/i.test(clean)) {
    return ERROR_CODE_LABELS.captcha_blocked[lang];
  }
  if (/rate limit|too many requests/i.test(clean)) {
    return ERROR_CODE_LABELS.rate_limited[lang];
  }
  if (/timed out|timeout/i.test(clean)) {
    return ERROR_CODE_LABELS.timeout[lang];
  }
  if (/no remaining uses|insufficient.*(quota|uses)/i.test(clean)) {
    return ERROR_CODE_LABELS.no_remaining_uses[lang];
  }

  return clean;
}

/** Translates a G3M error_code into VI or EN, falling back to message localization. */
export function localizeErrorCode(
  errorCode: string | undefined,
  fallbackMessage: string | undefined,
  lang: Language
): string {
  const code = (errorCode || '').trim().toLowerCase();
  if (code && ERROR_CODE_LABELS[code]) {
    return ERROR_CODE_LABELS[code][lang];
  }
  return localizeUpstreamMessage(fallbackMessage, lang);
}
