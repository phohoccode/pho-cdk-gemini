export function validateG3mAccount(item, seenEmails) {
  const email = String(item?.email || '').trim();
  const password = String(item?.password || '').trim();
  const method =
    item?.verification_method === 'backup_code' ? 'backup_code' : 'authenticator';

  if (!email || !email.includes('@')) {
    return {
      ok: false,
      error: {
        email: email || '(trống)',
        error_code: 'invalid_email',
        reason: 'Địa chỉ email không hợp lệ.',
      },
    };
  }
  if (!password) {
    return {
      ok: false,
      error: { email, error_code: 'missing_password', reason: 'Thiếu mật khẩu tài khoản.' },
    };
  }

  const emailKey = email.toLowerCase();
  if (seenEmails.has(emailKey)) {
    return {
      ok: false,
      error: {
        email,
        error_code: 'duplicate_email',
        reason: 'Email bị trùng trong danh sách gửi.',
      },
    };
  }
  seenEmails.add(emailKey);

  if (method === 'backup_code') {
    const code1 = String(item.backup_code_1 || '').trim();
    const code2 = String(item.backup_code_2 || '').trim();
    if (!/^\d{8}$/.test(code1) || !/^\d{8}$/.test(code2) || code1 === code2) {
      return {
        ok: false,
        error: {
          email,
          error_code: 'invalid_2fa',
          reason: 'Cần nhập đúng 2 mã Backup Code 8 chữ số khác nhau.',
        },
      };
    }
    return {
      ok: true,
      email,
      payload: {
        email,
        password,
        verification_method: 'backup_code',
        backup_code_1: code1,
        backup_code_2: code2,
      },
    };
  }

  const secretKey = String(item.secret_key || item.twofa_key || item['2fa'] || '').trim();
  if (!secretKey) {
    return {
      ok: false,
      error: {
        email,
        error_code: 'invalid_2fa',
        reason: 'Vui lòng nhập khoá bí mật Authenticator (Base32).',
      },
    };
  }

  return {
    ok: true,
    email,
    payload: {
      email,
      password,
      verification_method: 'authenticator',
      secret_key: secretKey,
    },
  };
}

export function extractUniqueMergeSources(cardKey, sourceCardKey, sourceCardKeys) {
  const rawSources = Array.isArray(sourceCardKeys)
    ? sourceCardKeys
    : String(sourceCardKey || '')
        .split(/[\r\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);

  const uniqueSources = [];
  const seen = new Set([String(cardKey || '').toUpperCase()]);
  for (const s of rawSources) {
    const upper = s.toUpperCase();
    if (!seen.has(upper)) {
      seen.add(upper);
      uniqueSources.push(s);
    }
  }
  return uniqueSources;
}
