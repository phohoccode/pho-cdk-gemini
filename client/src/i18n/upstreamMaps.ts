export interface LocalizedPair {
  vi: string;
  en: string;
}

export const STATUS_LABELS: Record<string, LocalizedPair> = {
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

export const VI_STATUS_TEXT_TO_KEY: Record<string, string> = {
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

export const STEP_LABELS: Record<string, LocalizedPair> = {
  queued: { vi: 'Đã xếp hàng', en: 'Queued' },
  processing: { vi: 'Đang xử lý', en: 'Processing' },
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
  step_cancelled: { vi: 'Đã huỷ', en: 'Cancelled' },
};

export const VI_STEP_LABEL_TO_KEY: Record<string, string> = Object.fromEntries(
  Object.entries(STEP_LABELS).map(([key, pair]) => [pair.vi.toLowerCase(), key])
);

export const MESSAGE_TRANSLATIONS: LocalizedPair[] = [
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
  { vi: 'Thẻ đã hết lượt', en: 'Card quota exhausted' },
  { vi: 'Đã sử dụng hết lượt', en: 'Card quota exhausted' },
  { vi: 'Hoàn tất', en: 'Completed' },
  { vi: 'Đã hủy', en: 'Cancelled' },
  { vi: 'Đã huỷ', en: 'Cancelled' },
  { vi: 'Thất bại', en: 'Failed' },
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
  { vi: 'Kích hoạt thành công', en: 'Activation completed' },
  { vi: 'Đang xếp hàng', en: 'Queued' },
  { vi: 'Đang chờ thiết bị xử lý', en: 'Waiting for a device' },
  { vi: 'Đang chờ trong hàng đợi', en: 'Waiting in queue' },
  { vi: 'Đang xử lý', en: 'Running' },
  { vi: 'Đang đăng ký gói', en: 'Subscribing' },
  { vi: 'Thất bại (Đã hoàn lại lượt)', en: 'Failed (Quota Refunded)' },
  { vi: 'Đã huỷ (Đã hoàn lại lượt)', en: 'Cancelled (Quota Refunded)' },
  {
    vi: 'Không tìm thấy tài khoản Google; vui lòng kiểm tra lại địa chỉ email.',
    en: 'Google account not found; please check the email address',
  },
];

export const ERROR_CODE_LABELS: Record<string, LocalizedPair> = {
  account_not_found: {
    vi: 'Không tìm thấy tài khoản Google; vui lòng kiểm tra lại địa chỉ email.',
    en: 'Google account not found; please check the email address.',
  },
  account_disabled: {
    vi: 'Tài khoản Google đã bị vô hiệu hoá hoặc tạm khoá.',
    en: 'Google account is disabled or locked.',
  },
  account_suspended: {
    vi: 'Tài khoản Google đã bị tạm ngưng hoạt động.',
    en: 'Google account is suspended.',
  },
  account_locked: {
    vi: 'Tài khoản Google đang bị khoá bảo mật.',
    en: 'Google account is locked for security.',
  },
  phone_verification_required: {
    vi: 'Google yêu cầu xác minh bằng số điện thoại.',
    en: 'Google requires phone number verification.',
  },
  phone_required: {
    vi: 'Google yêu cầu xác minh bằng số điện thoại.',
    en: 'Google requires phone number verification.',
  },
  recovery_required: {
    vi: 'Tài khoản yêu cầu xác minh khôi phục trước khi tiếp tục.',
    en: 'Account requires recovery verification before continuing.',
  },
  family_group_exists: {
    vi: 'Tài khoản đang thuộc Nhóm Gia đình (Family Group). Hãy rời nhóm gia đình rồi thử lại.',
    en: 'Account belongs to a Family Group. Please leave the family group and try again.',
  },
  in_family_group: {
    vi: 'Tài khoản đang thuộc Nhóm Gia đình (Family Group). Hãy rời nhóm gia đình rồi thử lại.',
    en: 'Account belongs to a Family Group. Please leave the family group and try again.',
  },
  not_eligible: {
    vi: 'Tài khoản không đủ điều kiện nhận ưu đãi này.',
    en: 'Account is not eligible for this offer.',
  },
  ineligible: {
    vi: 'Tài khoản không đủ điều kiện nhận ưu đãi này.',
    en: 'Account is not eligible for this offer.',
  },
  offer_not_eligible: {
    vi: 'Tài khoản không đủ điều kiện nhận ưu đãi này.',
    en: 'Account is not eligible for this offer.',
  },
  region_not_supported: {
    vi: 'Quốc gia/khu vực của tài khoản không hỗ trợ ưu đãi này.',
    en: 'Account region/country is not supported for this offer.',
  },
  country_not_supported: {
    vi: 'Quốc gia/khu vực của tài khoản không hỗ trợ ưu đãi này.',
    en: 'Account region/country is not supported for this offer.',
  },
  payment_failed: {
    vi: 'Thanh toán thất bại.',
    en: 'Payment failed.',
  },
  card_declined: {
    vi: 'Thẻ thanh toán bị từ chối.',
    en: 'Payment card was declined.',
  },
  timeout: {
    vi: 'Hết thời gian chờ xử lý tác vụ.',
    en: 'Task processing timed out.',
  },
  task_timeout: {
    vi: 'Hết thời gian chờ xử lý tác vụ.',
    en: 'Task processing timed out.',
  },
  disabled_cdk: {
    vi: 'Mã CDK đã bị vô hiệu hoá.',
    en: 'CDK is disabled.',
  },
  wrong_product: {
    vi: 'Mã CDK không thuộc gói Gemini 3 tháng.',
    en: 'CDK does not belong to Gemini 3 Months.',
  },
  no_remaining_uses: {
    vi: 'Thẻ đã hết lượt sử dụng.',
    en: 'No remaining uses on this CDK.',
  },
  insufficient_quota: {
    vi: 'Thẻ không đủ lượt còn lại.',
    en: 'Insufficient remaining quota.',
  },
  wrong_password: {
    vi: 'Sai mật khẩu tài khoản Google.',
    en: 'Incorrect Google account password.',
  },
  '2fa_not_enabled': {
    vi: 'Tài khoản chưa bật xác minh 2 bước (2FA).',
    en: '2-Step Verification is not enabled on this account.',
  },
  invalid_2fa: {
    vi: 'Mã 2FA / khoá bí mật hoặc backup code không hợp lệ.',
    en: 'Valid 2FA credentials are required.',
  },
  '2fa_option_unavailable_need_backup': {
    vi: 'Tài khoản không khả dụng tuỳ chọn TOTP hiện tại; vui lòng dùng Backup Code (2 × 8 số).',
    en: 'TOTP option is unavailable on this account; please use Backup Codes (2 × 8 digits).',
  },
  '2fa_option_unavailable_need_totp': {
    vi: 'Tài khoản không khả dụng tuỳ chọn Backup Code; vui lòng dùng khoá Authenticator (Base32).',
    en: 'Backup code option is unavailable on this account; please use Authenticator (Base32).',
  },
  '2fa_option_unavailable': {
    vi: 'Phương thức xác minh 2FA hiện không khả dụng cho tài khoản này.',
    en: 'The selected 2FA verification option is unavailable for this account.',
  },
  parental_supervision: {
    vi: 'Tài khoản đang bị giới hạn giám sát phụ huynh (Family Link / Parental Supervision).',
    en: 'Account is restricted by Parental Supervision / Family Link.',
  },
  payment_risk_blocked: {
    vi: 'Giao dịch bị hệ thống Google chặn do rủi ro thanh toán.',
    en: 'Blocked by Google payment risk check.',
  },
  system_channel_error: {
    vi: 'Hệ thống đang quá tải, lượt đã được hoàn lại. Vui lòng thử lại sau.',
    en: 'The service is temporarily busy; your quota has been refunded. Please try again later.',
  },
  captcha_blocked: {
    vi: 'Google yêu cầu xác minh CAPTCHA / chống bot.',
    en: 'Blocked by Google CAPTCHA verification.',
  },
  payment_profile_exists: {
    vi: 'Tài khoản vẫn còn hồ sơ thanh toán (Payment Profile). Hãy xoá hết hồ sơ thanh toán rồi thử lại.',
    en: 'Account still has an active payment profile. Please close all payment profiles and try again.',
  },
  google_one_already_active: {
    vi: 'Tài khoản đã có gói Google One đang hoạt động.',
    en: 'Google One subscription is already active on this account.',
  },
  login_notification_denied: {
    vi: 'Thông báo xác nhận đăng nhập bị từ chối hoặc hết hạn.',
    en: 'Login notification prompt was denied or expired.',
  },
  backup_code_not_enabled: {
    vi: 'Tài khoản chưa bật mã dự phòng (Backup codes).',
    en: 'Backup codes are not enabled on this account.',
  },
  name_field_not_found: {
    vi: 'Tài khoản chưa điền đầy đủ thông tin họ tên Google.',
    en: 'Google account is missing required name information.',
  },
  network_error: {
    vi: 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.',
    en: 'Unable to connect to the server. Please check your connection and try again.',
  },
  unknown_error: {
    vi: 'Đã xảy ra lỗi khi xử lý tài khoản. Vui lòng thử lại sau.',
    en: 'An error occurred while processing this account. Please try again later.',
  },
  rate_limited: {
    vi: 'Bạn thao tác quá nhanh. Vui lòng đợi vài giây rồi thử lại.',
    en: 'Too many requests. Please wait a few seconds and try again.',
  },
  upstream_unavailable: {
    vi: 'Hệ thống đang tạm gián đoạn. Vui lòng thử lại sau ít phút.',
    en: 'The service is temporarily unavailable. Please try again in a few minutes.',
  },
  upstream_error: {
    vi: 'Hệ thống xử lý gặp sự cố tạm thời. Vui lòng thử lại sau.',
    en: 'A temporary service error occurred. Please try again later.',
  },
  server_error: {
    vi: 'Máy chủ đang gặp sự cố tạm thời. Vui lòng thử lại sau.',
    en: 'The server encountered a temporary error. Please try again later.',
  },
  service_unavailable: {
    vi: 'Dịch vụ hiện chưa sẵn sàng. Vui lòng thử lại sau.',
    en: 'Service is currently unavailable. Please try again later.',
  },
  invalid_request: {
    vi: 'Thông tin gửi lên chưa hợp lệ. Vui lòng kiểm tra lại.',
    en: 'Invalid request data. Please check your input and try again.',
  },
  not_found: {
    vi: 'Không tìm thấy dữ liệu yêu cầu.',
    en: 'The requested item was not found.',
  },
  submission_outcome_unknown: {
    vi: 'Kết nối bị gián đoạn khi gửi. Hãy kiểm tra danh sách tiến trình trước khi gửi lại.',
    en: 'Connection timed out while submitting. Please check your task list before retrying.',
  },
  provider_status_unconfirmed: {
    vi: 'Chưa thể cập nhật trạng thái mới nhất. Vui lòng thử làm mới lại.',
    en: 'Unable to fetch the latest status right now. Please refresh again.',
  },
  active_tasks: {
    vi: 'Không thể gộp/đổi thẻ khi vẫn còn task đang chờ hoặc đang xử lý.',
    en: 'Cannot transform CDK while tasks are pending or running.',
  },
  refund_history: {
    vi: 'Thẻ từng được gửi qua hệ thống hoàn tiền nên không thể gộp/đổi.',
    en: 'CDK with refund history cannot be transformed.',
  },
  invalid_merge: {
    vi: 'Danh sách thẻ gộp không hợp lệ hoặc bị trùng.',
    en: 'Invalid or duplicate CDKs for merge.',
  },
  invalid_split: {
    vi: 'Thông số tách thẻ không hợp lệ.',
    en: 'Invalid CDK split parameters.',
  },
  insufficient_split_quota: {
    vi: 'Số lượt còn lại không đủ để tách thẻ.',
    en: 'Insufficient remaining uses to split this CDK.',
  },
  split_total_mismatch: {
    vi: 'Tổng số lượt tách không khớp với số lượt còn lại của thẻ.',
    en: 'Sum of split parts does not match remaining uses.',
  },
  invalid_batch: {
    vi: 'Danh sách gửi hàng loạt không hợp lệ (cần 1–200 mục).',
    en: 'Invalid batch size (1–200 items required).',
  },
  cannot_cancel_in_queue: {
    vi: 'Task đã vào hàng chờ chạy hoặc đang xử lý nên không thể huỷ.',
    en: 'Task is already in the execution queue and cannot be cancelled.',
  },
  task_not_cancelable: {
    vi: 'Task hiện tại không thể huỷ.',
    en: 'This task cannot be cancelled.',
  },
  maintenance: {
    vi: 'Hệ thống đang bảo trì và tạm ngừng nhận yêu cầu mới.',
    en: 'The service is currently under maintenance and paused for new requests.',
  },
  invalid_cdk: {
    vi: 'Mã thẻ không hợp lệ hoặc không tồn tại.',
    en: 'Invalid or unknown card key.',
  },
  invalid_email: {
    vi: 'Địa chỉ email không hợp lệ.',
    en: 'Invalid email address.',
  },
  missing_password: {
    vi: 'Thiếu mật khẩu tài khoản.',
    en: 'Missing account password.',
  },
  duplicate_email: {
    vi: 'Email bị trùng trong danh sách gửi.',
    en: 'Duplicate email in request.',
  },
  cancel_not_supported: {
    vi: 'Tác vụ này không hỗ trợ huỷ sau khi đã gửi.',
    en: 'This task cannot be cancelled once submitted.',
  },
};
