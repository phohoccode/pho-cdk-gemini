export function maskCardKey(key) {
  const clean = String(key || '').trim();
  if (clean.length <= 10) return clean;
  return `${clean.slice(0, 6)}..${clean.slice(-4)}`;
}

export function formatQuota(units) {
  const value = Math.max(0, Number(units) || 0) / 2;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function extractCardKeyFromRequest(req) {
  return String(
    req.body?.card_key || req.query?.card_key || req.get('x-card-key') || ''
  ).trim();
}
