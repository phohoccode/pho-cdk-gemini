export interface ParsedAccount {
  email: string;
  password: string;
  twofa_key: string;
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
  const twofa_key = cleaned.slice(2).join(' ').trim();

  if (!email) return null;
  return { email, password, twofa_key };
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
