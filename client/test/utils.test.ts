import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickAccounts } from '../src/lib/accountParser.ts';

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
});
