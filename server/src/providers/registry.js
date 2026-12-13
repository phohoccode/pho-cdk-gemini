import { extractCardKeyFromRequest } from '../utils/cardFormat.js';

export function resolveProvider(req, providers = []) {
  const explicit = String(
    req.get('x-cdk-provider') || req.query?.provider || req.body?.provider || ''
  )
    .trim()
    .toLowerCase();

  if (explicit === 'legacy') {
    return null;
  }

  if (explicit) {
    const matchedByName = providers.find((p) => p.name === explicit);
    if (matchedByName) return matchedByName;
  }

  const cardKey =
    extractCardKeyFromRequest(req) ||
    String(req.body?.cdks?.[0] || req.body?.entries?.[0]?.cdk || '').trim();
  if (cardKey) {
    const matchedByKey = providers.find(
      (p) => typeof p.matchKey === 'function' && p.matchKey(cardKey)
    );
    if (matchedByKey) return matchedByKey;
  }

  return null;
}

export function createProviderRouter({ legacyMiddleware, providers = [] }) {
  return function providerDispatchMiddleware(req, res, next) {
    const provider = resolveProvider(req, providers);
    if (provider?.router) {
      return provider.router(req, res, next);
    }
    return legacyMiddleware(req, res, next);
  };
}
