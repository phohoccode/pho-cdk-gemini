export function parseAccountLines(accountsText) {
  return String(accountsText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const normalized = line.includes('----')
        ? line.split('----')
        : line.includes('|')
        ? line.split('|')
        : line.includes('\t')
        ? line.split('\t')
        : line.split('/');
      const parts = normalized.map((p) => p.trim());
      const email = parts[0] || '';
      const password = parts[1] || '';

      if (parts.length >= 4 && /^\d{8}$/.test(parts[2]) && /^\d{8}$/.test(parts[3])) {
        return {
          email,
          password,
          twofa_key: `${parts[2]} ${parts[3]}`,
          verification_method: 'backup_code',
          backup_code_1: parts[2],
          backup_code_2: parts[3],
        };
      }

      const rawTwoFa = parts.slice(2).join(' ').trim();
      const backupMatch = rawTwoFa.match(/^(\d{8})[\s,]+(\d{8})$/);
      if (backupMatch) {
        return {
          email,
          password,
          twofa_key: `${backupMatch[1]} ${backupMatch[2]}`,
          verification_method: 'backup_code',
          backup_code_1: backupMatch[1],
          backup_code_2: backupMatch[2],
        };
      }

      return {
        email,
        password,
        twofa_key: rawTwoFa,
        verification_method: 'authenticator',
        secret_key: rawTwoFa,
      };
    });
}
