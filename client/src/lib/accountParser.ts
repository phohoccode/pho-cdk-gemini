export interface ParsedAccount {
  email: string;
  password: string;
  twofa_key: string;
  verification_method?: 'authenticator' | 'backup_code';
  backup_code_1?: string;
  backup_code_2?: string;
}

export interface QuickParseStats {
  lineCount: number;
  validCount: number;
  duplicateCount: number;
  accounts: ParsedAccount[];
  duplicateEmails: string[];
}

export function splitAccountLine(rawLine: string): ParsedAccount | null {
  const line = rawLine.trim();
  if (!line) return null;

  let parts: string[] = [];
  if (line.includes('----')) {
    parts = line.split('----');
  } else if (line.includes('|')) {
    parts = line.split('|');
  } else if (line.includes('\t')) {
    parts = line.split('\t');
  } else if (line.includes('/')) {
    parts = line.split('/');
  } else {
    parts = line.split(/\s+/);
  }

  const cleaned = parts.map((p) => p.trim());
  const email = cleaned[0] || '';
  const password = cleaned[1] || '';

  if (!email) return null;

  if (cleaned.length >= 4 && /^\d{8}$/.test(cleaned[2]) && /^\d{8}$/.test(cleaned[3])) {
    return {
      email,
      password,
      twofa_key: `${cleaned[2]} ${cleaned[3]}`,
      verification_method: 'backup_code',
      backup_code_1: cleaned[2],
      backup_code_2: cleaned[3],
    };
  }

  const twofa_key = cleaned.slice(2).join(' ').trim();
  const backupMatch = twofa_key.match(/^(\d{8})[\s,]+(\d{8})$/);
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

  return { email, password, twofa_key, verification_method: 'authenticator' };
}

export function parseQuickAccounts(rawText: string): QuickParseStats {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const accounts: ParsedAccount[] = [];
  const duplicateEmails: string[] = [];

  for (const line of lines) {
    const parsed = splitAccountLine(line);
    if (!parsed) continue;
    const key = parsed.email.toLowerCase();
    if (seen.has(key)) {
      duplicateEmails.push(parsed.email);
      continue;
    }
    seen.add(key);
    accounts.push(parsed);
  }

  return {
    lineCount: lines.length,
    validCount: accounts.length,
    duplicateCount: duplicateEmails.length,
    accounts,
    duplicateEmails,
  };
}
