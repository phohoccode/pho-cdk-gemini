import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickAccounts } from '../src/lib/accountParser.ts';
import {
  detectCdkProvider,
  maskCardKey,
  normalizeCardKeyInput,
} from '../src/lib/http.ts';
import {
  localizeErrorCode,
  localizePlanName,
  localizeStatusText,
  localizeStepLabel,
  localizeUpstreamMessage,
} from '../src/lib/localize.ts';
import {
  filterTasksByStatus,
  formatQuotaFromUnits,
  getStatusBadgeVariant,
  getTaskUniqueKey,
  isFailureStatus,
  isTerminalStatus,
  parseCardKeysInput,
  runWithConcurrency,
  sortUnifiedTasks,
  summarizeTimeline,
} from '../src/lib/taskUtils.ts';

describe('Client Utilities', () => {
  it('parses quick accounts across delimiters and skips duplicates', () => {
    const raw = [
      'a@gmail.com | pass1 | SECRET1',
      'b@gmail.com\tpass2\tSECRET2',
      'c@gmail.com/pass3/SECRET3',
      'd@gmail.com----pass4----SECRET4',
      'A@gmail.com | dup | SECRET_DUP',
    ].join('\n');

    const res = parseQuickAccounts(raw);
    assert.equal(res.lineCount, 5);
    assert.equal(res.validCount, 4);
    assert.equal(res.duplicateCount, 1);
    assert.deepEqual(res.duplicateEmails, ['A@gmail.com']);
    assert.equal(res.accounts[3].twofa_key, 'SECRET4');
  });

  it('localizes upstream task statuses, 11 step labels, plan names, and messages', () => {
    assert.equal(
      localizeStatusText({ status: 'bind_success', status_text: 'Đăng ký thành công' }, 'en'),
      'Subscribed'
    );
    assert.equal(
      localizeStatusText({ status: 'cancelled', status_text: 'Đã hủy' }, 'en'),
      'Cancelled'
    );
    assert.equal(
      localizeStatusText({ status: 'failed', status_text: 'Thất bại' }, 'en'),
      'Failed'
    );
    assert.equal(
      localizeStepLabel({ key: 'queued', label: 'Đã xếp hàng' }, 'en'),
      'Queued'
    );
    assert.equal(
      localizeStepLabel({ key: 'binding_card', label: 'Gắn phương thức thanh toán' }, 'en'),
      'Bind payment'
    );
    assert.equal(
      localizeStepLabel({ key: 'completed', label: 'Hoàn tất' }, 'en'),
      'Completed'
    );
    assert.equal(
      localizePlanName('Giao thức thiết bị Xiaomi thật - 3 tháng', 'vi'),
      'Xiaomi máy thật - 3 tháng'
    );
    assert.equal(
      localizePlanName('Giao thức thiết bị Xiaomi thật - 3 tháng', 'en'),
      'Real Xiaomi Device - 3 Months'
    );
    assert.equal(
      localizeUpstreamMessage('Đã hủy hàng chờ và hoàn lại lượt.', 'en'),
      'Removed from queue and refunded quota.'
    );
    assert.equal(
      localizeUpstreamMessage(
        'Không thể gắn phương thức thanh toán. Hãy xóa hồ sơ thanh toán hoặc rời nhóm gia đình rồi thử lại.',
        'en'
      ),
      'Unable to attach payment method. Please delete your payment profiles or leave your family group and try again.'
    );
  });

  it('parses backup codes and localizes G3M error codes', () => {
    const raw = [
      'b1@gmail.com | pass1 | 12345678 | 87654321',
      'b2@gmail.com | pass2 | 11223344 55667788',
      'a1@gmail.com | pass3 | JBSWY3DPEHPK3PXP',
    ].join('\n');

    const res = parseQuickAccounts(raw);
    assert.equal(res.validCount, 3);
    assert.equal(res.accounts[0].verification_method, 'backup_code');
    assert.equal(res.accounts[0].backup_code_1, '12345678');
    assert.equal(res.accounts[0].backup_code_2, '87654321');
    assert.equal(res.accounts[1].verification_method, 'backup_code');
    assert.equal(res.accounts[1].backup_code_1, '11223344');
    assert.equal(res.accounts[1].backup_code_2, '55667788');
    assert.equal(res.accounts[2].verification_method, 'authenticator');
    assert.equal(res.accounts[2].twofa_key, 'JBSWY3DPEHPK3PXP');

    assert.equal(
      localizeErrorCode('wrong_password', 'Incorrect password', 'vi'),
      'Sai mật khẩu tài khoản Google.'
    );
    assert.equal(
      localizeErrorCode('payment_profile_exists', '', 'en'),
      'Account still has an active payment profile. Please close all payment profiles and try again.'
    );
    assert.equal(
      localizeErrorCode('cannot_cancel_in_queue', '', 'vi'),
      'Task đã vào hàng chờ chạy hoặc đang xử lý nên không thể huỷ.'
    );
    assert.equal(
      localizeErrorCode('2fa_option_unavailable_need_backup', '', 'en'),
      'TOTP option is unavailable on this account; please use Backup Codes (2 × 8 digits).'
    );
    assert.equal(
      localizeErrorCode(
        'account_not_found',
        'Google account not found; please check the email address',
        'vi'
      ),
      'Không tìm thấy tài khoản Google; vui lòng kiểm tra lại địa chỉ email.'
    );
    assert.equal(
      localizeStatusText({ status: 'pending', status_text: 'Queued' }, 'vi'),
      'Đang xếp hàng'
    );
    assert.equal(
      localizeUpstreamMessage('Failed (Quota Refunded)', 'vi'),
      'Thất bại (Đã hoàn lại lượt)'
    );
    assert.equal(
      localizeUpstreamMessage('Thất bại (Đã hoàn lại lượt)', 'en'),
      'Failed (Quota Refunded)'
    );
    assert.equal(localizePlanName('Gemini 3 Months', 'vi'), 'Gemini 3 tháng');
    assert.equal(localizePlanName('Gemini 3 tháng', 'en'), 'Gemini 3 Months');
  });

  it('handles provider detection, task utils, and queue normalization', () => {
    assert.equal(detectCdkProvider('G3M-abc-123'), 'g3m');
    assert.equal(detectCdkProvider('P3M-1234-5678'), 'legacy');
    assert.equal(normalizeCardKeyInput('  g3m-AbC123  '), 'g3m-AbC123');
    assert.equal(normalizeCardKeyInput('  p3m-abc  '), 'P3M-ABC');
    assert.equal(maskCardKey('G3M-1234-5678-9999'), 'G3M-12..9999');

    assert.equal(getStatusBadgeVariant('success'), 'lime');
    assert.equal(getStatusBadgeVariant('running'), 'cyan');
    assert.equal(getStatusBadgeVariant('pending'), 'neutral');
    assert.equal(getStatusBadgeVariant('failed'), 'red');
    assert.equal(isFailureStatus('bind_failed'), true);
    assert.equal(isTerminalStatus('running'), false);
    assert.equal(isTerminalStatus('success'), true);
    assert.equal(formatQuotaFromUnits(3), '1.5');

    assert.equal(
      summarizeTimeline(
        [
          { key: 'queued', label: 'Đã xếp hàng', state: 'done' },
          { key: 'login', label: 'Đăng nhập', state: 'active' },
          { key: 'completed', label: 'Hoàn tất', state: 'pending' },
        ],
        'en'
      ),
      '2/3 · Sign in'
    );
  });

  it('parses multi-card keys, sorts/filters unified tasks, and caps concurrency', async () => {
    const keys = parseCardKeysInput(
      '  p3m-aaa-111 \n g3m-BbB-222, P3M-AAA-111; g3m-CcC-333 \n'
    );
    assert.deepEqual(keys, ['P3M-AAA-111', 'g3m-BbB-222', 'g3m-CcC-333']);

    const unified = sortUnifiedTasks([
      {
        task_id: '1',
        status: 'success',
        updated_at: '2026-12-16T10:00:00Z',
        source_card_key: 'P3M-AAA-111',
      },
      {
        task_id: '2',
        status: 'running',
        updated_at: '2026-12-16T09:00:00Z',
        source_card_key: 'g3m-BbB-222',
      },
      {
        task_id: '3',
        status: 'failed',
        updated_at: '2026-12-16T11:00:00Z',
        source_card_key: 'P3M-AAA-111',
      },
      {
        task_id: '4',
        status: 'queued',
        updated_at: '2026-12-16T09:30:00Z',
        source_card_key: 'g3m-CcC-333',
      },
    ]);

    // Active tasks (queued/running) come first, ordered newest first
    assert.deepEqual(
      unified.map((t) => t.task_id),
      ['4', '2', '3', '1']
    );
    assert.equal(filterTasksByStatus(unified, 'active').length, 2);
    assert.equal(filterTasksByStatus(unified, 'success').length, 1);
    assert.equal(filterTasksByStatus(unified, 'failed').length, 1);
    assert.equal(
      getTaskUniqueKey({ task_id: '10', source_card_key: 'g3m-BbB-222' }),
      'g3m-BbB-222:10'
    );

    let inflight = 0;
    let maxInflight = 0;
    const out = await runWithConcurrency([1, 2, 3, 4, 5, 6], 2, async (n) => {
      inflight += 1;
      maxInflight = Math.max(maxInflight, inflight);
      await new Promise((r) => setTimeout(r, 10));
      inflight -= 1;
      return n * 10;
    });
    assert.equal(maxInflight, 2);
    assert.deepEqual(out, [10, 20, 30, 40, 50, 60]);
  });

  it('normalizes raw technical, HTTP, and English responses into user-friendly messages', () => {
    assert.equal(
      localizeUpstreamMessage('G3M upstream error: fetch failed (ECONNREFUSED 127.0.0.1:9000)', 'vi'),
      'Hệ thống đang tạm gián đoạn. Vui lòng thử lại sau ít phút.'
    );
    assert.equal(
      localizeUpstreamMessage('Upstream proxy error: Connection failed', 'en'),
      'The service is temporarily unavailable. Please try again in a few minutes.'
    );
    assert.equal(
      localizeUpstreamMessage('Request failed (429)', 'vi'),
      'Bạn thao tác quá nhanh. Vui lòng đợi vài giây rồi thử lại.'
    );
    assert.equal(
      localizeUpstreamMessage('Request failed (404)', 'vi'),
      'Dịch vụ hiện chưa sẵn sàng. Vui lòng thử lại sau.'
    );
    assert.equal(
      localizeUpstreamMessage('Invalid card key.', 'vi'),
      'Mã thẻ không hợp lệ hoặc không tồn tại.'
    );
    assert.equal(
      localizeUpstreamMessage('Rate limit exceeded. Retry after 12s', 'vi'),
      'Bạn thao tác quá nhanh. Vui lòng thử lại sau 12 giây.'
    );
    assert.equal(
      localizeErrorCode('network_error', 'Failed to fetch', 'vi'),
      'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng và thử lại.'
    );
  });
});
