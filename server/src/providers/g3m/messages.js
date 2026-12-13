export const G3M_STATUS_TEXT_VI = {
  queued: 'Đang xếp hàng',
  pending: 'Đang xếp hàng',
  running: 'Đang xử lý',
  processing: 'Đang xử lý',
  subscribing: 'Đang xử lý',
  success: 'Hoàn tất',
  done: 'Hoàn tất',
  completed: 'Hoàn tất',
  failed: 'Thất bại',
  cancelled: 'Đã huỷ',
  canceled: 'Đã huỷ',
};

export const G3M_ERROR_CODE_VI = {
  account_not_found: 'Không tìm thấy tài khoản Google; vui lòng kiểm tra lại địa chỉ email.',
  account_disabled: 'Tài khoản Google đã bị vô hiệu hoá hoặc tạm khoá.',
  account_suspended: 'Tài khoản Google đã bị tạm ngưng hoạt động.',
  account_locked: 'Tài khoản Google đang bị khoá bảo mật.',
  wrong_password: 'Sai mật khẩu tài khoản Google.',
  '2fa_not_enabled': 'Tài khoản chưa bật xác minh 2 bước (2FA).',
  invalid_2fa: 'Mã 2FA / khoá bí mật hoặc backup code không hợp lệ.',
  '2fa_option_unavailable_need_backup':
    'Tài khoản không khả dụng tuỳ chọn TOTP hiện tại; vui lòng dùng Backup Code (2 × 8 số).',
  '2fa_option_unavailable_need_totp':
    'Tài khoản không khả dụng tuỳ chọn Backup Code; vui lòng dùng khoá Authenticator (Base32).',
  '2fa_option_unavailable':
    'Phương thức xác minh 2FA hiện không khả dụng cho tài khoản này.',
  parental_supervision:
    'Tài khoản đang bị giới hạn giám sát phụ huynh (Family Link / Parental Supervision).',
  payment_risk_blocked:
    'Giao dịch bị hệ thống Google chặn do rủi ro thanh toán.',
  system_channel_error:
    'Lỗi kênh xử lý từ hệ thống nguồn; lượt đã được hoàn lại, vui lòng thử lại sau.',
  captcha_blocked: 'Google yêu cầu xác minh CAPTCHA / chống bot.',
  phone_verification_required: 'Google yêu cầu xác minh bằng số điện thoại.',
  phone_required: 'Google yêu cầu xác minh bằng số điện thoại.',
  recovery_required: 'Tài khoản yêu cầu xác minh khôi phục trước khi tiếp tục.',
  payment_profile_exists:
    'Tài khoản vẫn còn hồ sơ thanh toán (Payment Profile). Hãy xoá hết hồ sơ thanh toán rồi thử lại.',
  family_group_exists:
    'Tài khoản đang thuộc Nhóm Gia đình (Family Group). Hãy rời nhóm gia đình rồi thử lại.',
  in_family_group:
    'Tài khoản đang thuộc Nhóm Gia đình (Family Group). Hãy rời nhóm gia đình rồi thử lại.',
  google_one_already_active: 'Tài khoản đã có gói Google One đang hoạt động.',
  not_eligible: 'Tài khoản không đủ điều kiện nhận ưu đãi này.',
  ineligible: 'Tài khoản không đủ điều kiện nhận ưu đãi này.',
  offer_not_eligible: 'Tài khoản không đủ điều kiện nhận ưu đãi này.',
  region_not_supported: 'Quốc gia/khu vực của tài khoản không hỗ trợ ưu đãi này.',
  country_not_supported: 'Quốc gia/khu vực của tài khoản không hỗ trợ ưu đãi này.',
  payment_failed: 'Thanh toán thất bại.',
  card_declined: 'Thẻ thanh toán bị từ chối.',
  login_notification_denied: 'Thông báo xác nhận đăng nhập bị từ chối hoặc hết hạn.',
  backup_code_not_enabled: 'Tài khoản chưa bật mã dự phòng (Backup codes).',
  name_field_not_found: 'Không tìm thấy trường nhập tên trong quá trình đăng ký.',
  network_error: 'Lỗi kết nối mạng từ thiết bị xử lý.',
  timeout: 'Hết thời gian chờ xử lý tác vụ.',
  task_timeout: 'Hết thời gian chờ xử lý tác vụ.',
  unknown_error: 'Lỗi không xác định khi xử lý tài khoản.',
  cannot_cancel_in_queue:
    'Task đã vào hàng chờ chạy hoặc đang xử lý nên không thể huỷ.',
  task_not_cancelable: 'Task hiện tại không thể huỷ.',
  maintenance: 'Hệ thống G3M đang bảo trì và tạm ngừng thao tác ghi.',
  rate_limited: 'Vượt quá giới hạn tốc độ gửi yêu cầu. Vui lòng đợi một chút rồi thử lại.',
  upstream_unavailable: 'Hệ thống nguồn tạm thời không khả dụng.',
  submission_outcome_unknown:
    'Không rõ trạng thái gửi lên hệ thống nguồn (timeout). Vui lòng kiểm tra lại tiến trình trước khi gửi lại.',
  provider_status_unconfirmed: 'Chưa thể làm mới trạng thái mới nhất từ hệ thống nguồn.',
  active_tasks: 'Không thể gộp/đổi thẻ khi vẫn còn task đang chờ hoặc đang xử lý.',
  refund_history: 'Thẻ từng được gửi qua hệ thống hoàn tiền nên không thể gộp/đổi.',
  invalid_merge: 'Danh sách thẻ gộp không hợp lệ hoặc bị trùng.',
  invalid_split: 'Thông số tách thẻ không hợp lệ.',
  insufficient_split_quota: 'Số lượt còn lại không đủ để tách thẻ.',
  split_total_mismatch: 'Tổng số lượt tách không khớp với số lượt còn lại của thẻ.',
  invalid_cdk: 'Mã CDK không hợp lệ hoặc không tồn tại.',
  disabled_cdk: 'Mã CDK đã bị vô hiệu hoá.',
  wrong_product: 'Mã CDK không thuộc gói Gemini 3 tháng.',
  no_remaining_uses: 'Thẻ đã hết lượt sử dụng.',
  insufficient_quota: 'Thẻ không đủ lượt còn lại.',
  idempotency_conflict: 'Yêu cầu bị trùng mã định danh với nội dung khác.',
  invalid_email: 'Địa chỉ email không hợp lệ.',
  missing_password: 'Thiếu mật khẩu tài khoản.',
  duplicate_email: 'Email bị trùng trong danh sách gửi.',
  cancel_not_supported: 'Nguồn G3M không hỗ trợ huỷ task sau khi đã gửi.',
};

const EXACT_PHRASE_VI = {
  queued: 'Đang xếp hàng',
  pending: 'Đang xếp hàng',
  'waiting for a device': 'Đang chờ thiết bị xử lý',
  'waiting in queue': 'Đang chờ trong hàng đợi',
  running: 'Đang xử lý',
  processing: 'Đang xử lý',
  subscribing: 'Đang đăng ký gói',
  completed: 'Hoàn tất',
  success: 'Hoàn tất',
  'activation completed': 'Kích hoạt thành công',
  failed: 'Thất bại',
  'failed (quota refunded)': 'Thất bại (Đã hoàn lại lượt)',
  cancelled: 'Đã huỷ',
  canceled: 'Đã huỷ',
  'cancelled (quota refunded)': 'Đã huỷ (Đã hoàn lại lượt)',
  'canceled (quota refunded)': 'Đã huỷ (Đã hoàn lại lượt)',
  'google account not found; please check the email address':
    'Không tìm thấy tài khoản Google; vui lòng kiểm tra lại địa chỉ email.',
  'incorrect password': 'Sai mật khẩu tài khoản Google.',
  'wrong password': 'Sai mật khẩu tài khoản Google.',
  'invalid or unknown cdk.': 'Mã CDK không hợp lệ hoặc không tồn tại.',
  'invalid or unknown cdk': 'Mã CDK không hợp lệ hoặc không tồn tại.',
  'valid 2fa credentials are required.': 'Mã 2FA / khoá bí mật hoặc backup code không hợp lệ.',
  'rate limit exceeded. please retry later.':
    'Vượt quá giới hạn tốc độ gửi yêu cầu. Vui lòng đợi một chút rồi thử lại.',
  'no remaining uses': 'Thẻ đã hết lượt sử dụng.',
  'no remaining uses.': 'Thẻ đã hết lượt sử dụng.',
};

export function normalizeStatusTextVi(status, rawStatusText) {
  const key = String(status || '').trim().toLowerCase();
  if (G3M_STATUS_TEXT_VI[key]) {
    return G3M_STATUS_TEXT_VI[key];
  }
  const cleanRaw = String(rawStatusText || '').trim();
  const mapped = EXACT_PHRASE_VI[cleanRaw.toLowerCase()];
  return mapped || cleanRaw || 'Đang xếp hàng';
}

export function translateG3mMessageVi(errorCode, rawMessage, options = {}) {
  const code = String(errorCode || '').trim().toLowerCase();
  const clean = String(rawMessage || '').trim();
  if (code === 'maintenance') {
    return clean
      ? `Hệ thống G3M đang bảo trì: ${clean}`
      : G3M_ERROR_CODE_VI.maintenance;
  }
  if (code && G3M_ERROR_CODE_VI[code]) {
    return G3M_ERROR_CODE_VI[code];
  }

  if (!clean) {
    if (options.status === 'failed' && options.refunded) {
      return 'Thất bại (Đã hoàn lại lượt)';
    }
    return '';
  }

  const lower = clean.toLowerCase();
  if (EXACT_PHRASE_VI[lower]) {
    return EXACT_PHRASE_VI[lower];
  }

  const refundedMatch = clean.match(/^(.*?)\s*\(quota refunded\)$/i);
  if (refundedMatch) {
    const inner = refundedMatch[1].trim();
    const translatedInner = translateG3mMessageVi('', inner) || inner;
    return `${translatedInner} (Đã hoàn lại lượt)`;
  }

  const retryMatch = clean.match(/retry after\s+(\d+)\s*s/i);
  if (retryMatch && /rate limit/i.test(clean)) {
    return `Vượt quá giới hạn tốc độ. Vui lòng thử lại sau ${retryMatch[1]} giây.`;
  }

  if (/account not found|couldn.?t find your google account/i.test(clean)) {
    return G3M_ERROR_CODE_VI.account_not_found;
  }
  if (/incorrect password|wrong password/i.test(clean)) {
    return G3M_ERROR_CODE_VI.wrong_password;
  }
  if (/payment profile/i.test(clean)) {
    return G3M_ERROR_CODE_VI.payment_profile_exists;
  }
  if (/family group/i.test(clean)) {
    return G3M_ERROR_CODE_VI.family_group_exists;
  }
  if (/already active|already subscribed/i.test(clean)) {
    return G3M_ERROR_CODE_VI.google_one_already_active;
  }
  if (/not eligible|ineligible/i.test(clean)) {
    return G3M_ERROR_CODE_VI.not_eligible;
  }
  if (/captcha/i.test(clean)) {
    return G3M_ERROR_CODE_VI.captcha_blocked;
  }
  if (/backup code/i.test(clean)) {
    return G3M_ERROR_CODE_VI.backup_code_not_enabled;
  }
  if (/2fa|two.?factor|authenticator/i.test(clean)) {
    return G3M_ERROR_CODE_VI.invalid_2fa;
  }
  if (/timed out|timeout/i.test(clean)) {
    return 'Hệ thống nguồn phản hồi quá thời gian chờ. Vui lòng thử lại sau.';
  }
  if (/invalid email/i.test(clean)) {
    return G3M_ERROR_CODE_VI.invalid_email;
  }
  if (/invalid.*cdk|unknown cdk/i.test(clean)) {
    return G3M_ERROR_CODE_VI.invalid_cdk;
  }
  if (/no remaining uses|insufficient.*(quota|uses)/i.test(clean)) {
    return G3M_ERROR_CODE_VI.no_remaining_uses;
  }

  return clean;
}
