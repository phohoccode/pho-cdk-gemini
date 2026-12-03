import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickAccounts } from '../src/lib/accountParser.ts';
import {
  localizePlanName,
  localizeStatusText,
  localizeStepLabel,
  localizeUpstreamMessage,
} from '../src/lib/localize.ts';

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
});
