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
