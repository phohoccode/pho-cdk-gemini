import type { Language } from '@/i18n/translations';
import type { TaskItem, TaskProgressStep } from '@/lib/api';

const STATUS_LABELS: Record<string, { vi: string; en: string }> = {
  queued: { vi: 'Đang xếp hàng', en: 'Queued' },
  pending: { vi: 'Đang xếp hàng', en: 'Queued' },
  running: { vi: 'Đang xử lý', en: 'Running' },
  done: { vi: 'Hoàn tất', en: 'Completed' },
  success: { vi: 'Hoàn tất', en: 'Completed' },
  bind_success: { vi: 'Đăng ký thành công', en: 'Subscribed' },
  bind_failed: { vi: 'Lỗi thanh toán', en: 'Payment failed' },
  failed: { vi: 'Thất bại', en: 'Failed' },
  daohao: { vi: 'Tài khoản lỗi', en: 'Account invalid' },
  cancelled: { vi: 'Đã huỷ', en: 'Cancelled' },
};

const VI_STATUS_TEXT_TO_KEY: Record<string, string> = {
  'đang xếp hàng': 'queued',
  'đã xếp hàng': 'queued',
  'đang chạy': 'running',
  'đang xử lý': 'running',
  'hoàn tất': 'done',
  'hoàn thành': 'done',
  'đăng ký thành công': 'bind_success',
  'lỗi thanh toán': 'bind_failed',
  'thất bại': 'failed',
  'đã hủy': 'cancelled',
  'đã huỷ': 'cancelled',
};

const STEP_LABELS: Record<string, { vi: string; en: string }> = {
  queued: { vi: 'Đã xếp hàng', en: 'Queued' },
  dispatched: { vi: 'Đã gửi sang hệ thống xử lý', en: 'Dispatched' },
  proxy_setup: { vi: 'Thiết lập proxy', en: 'Proxy setup' },
  login: { vi: 'Đăng nhập', en: 'Sign in' },
  verify_2fa: { vi: 'Xác thực 2FA', en: 'Verify 2FA' },
  post_login: { vi: 'Xử lý sau đăng nhập', en: 'Post-login check' },
  checking_eligibility: {
    vi: 'Kiểm tra điều kiện đăng ký',
    en: 'Check eligibility',
  },
  extracting_link: { vi: 'Trích xuất link ưu đãi', en: 'Extract offer link' },
  binding_card: { vi: 'Gắn phương thức thanh toán', en: 'Bind payment' },
  subscribing: { vi: 'Gửi đăng ký', en: 'Submit subscription' },
  completed: { vi: 'Hoàn tất', en: 'Completed' },
  step_failed: { vi: 'Thất bại', en: 'Failed' },
};

const VI_STEP_LABEL_TO_KEY: Record<string, string> = Object.fromEntries(
  Object.entries(STEP_LABELS).map(([key, pair]) => [
    pair.vi.toLowerCase(),
    key,
  ])
);

const MESSAGE_TRANSLATIONS: Array<{ vi: string; en: string }> = [
  {
    vi: 'Không thể gắn phương thức thanh toán. Hãy xóa hồ sơ thanh toán hoặc rời nhóm gia đình rồi thử lại.',
    en: 'Unable to attach payment method. Please delete your payment profiles or leave your family group and try again.',
  },
  {
    vi: 'Chưa bật Authenticator. Vui lòng bật xác minh hai bước bằng Authenticator cho tài khoản.',
    en: 'Authenticator 2FA is not enabled. Please enable 2-Step Verification with an Authenticator app for this account.',
  },
  {
    vi: 'Google yêu cầu xác minh người dùng. Hãy đăng nhập thủ công, liên kết số điện thoại rồi thử lại.',
    en: 'Google requires user verification. Please sign in manually, link a phone number, and try again.',
  },
  {
    vi: 'Đã hủy hàng chờ và hoàn lại lượt.',
    en: 'Removed from queue and refunded quota.',
  },
  {
    vi: 'Đã huỷ hàng chờ và hoàn lại lượt.',
    en: 'Removed from queue and refunded quota.',
  },
  {
    vi: 'Thẻ đã hết lượt',
    en: 'Card quota exhausted',
  },
  {
    vi: 'Đã sử dụng hết lượt',
    en: 'Card quota exhausted',
  },
  {
    vi: 'Hoàn tất',
    en: 'Completed',
  },
  {
    vi: 'Đã hủy',
    en: 'Cancelled',
  },
  {
    vi: 'Đã huỷ',
    en: 'Cancelled',
  },
  {
    vi: 'Thất bại',
    en: 'Failed',
  },
  {
    vi: 'Trích xuất liên kết ưu đãi thành công.',
    en: 'Promo link extracted successfully.',
  },
  {
    vi: 'Đăng ký gói thành công.',
    en: 'Subscription activated successfully.',
  },
  {
    vi: 'Gắn thẻ thanh toán thất bại (-0.5 lượt); đã trả về link ưu đãi.',
    en: 'Payment binding failed (-0.5 quota); promo link returned.',
  },
  {
    vi: 'Không thể hoàn tất bước xác minh đăng nhập.',
    en: 'Authentication challenge could not be completed.',
  },
];

/** Returns a localized badge label for a task status across VI and EN. */
export function localizeStatusText(
  task: Pick<TaskItem, 'status' | 'status_text'>,
  lang: Language
): string {
  const statusKey = (task.status || '').trim().toLowerCase();
  const mappedByStatus = STATUS_LABELS[statusKey];
  if (mappedByStatus) {
    if (lang === 'en') return mappedByStatus.en;
    return task.status_text || mappedByStatus.vi;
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
    return out.replace(/Giao thức thiết bị Xiaomi thật/gi, 'Xiaomi máy thật');
  }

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
  }

  return clean;
}
