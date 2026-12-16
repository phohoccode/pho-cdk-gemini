import * as React from 'react';
import {
  api,
  ApiError,
  detectCdkProvider,
  normalizeCardKeyInput,
  type CardInfo,
  type CardSelection,
  type CdkProvider,
  type SavedCardEntry,
} from '@/lib/api';
import { localizeErrorCode, localizeUpstreamMessage } from '@/lib/localize';
import { parseCardKeysInput, runWithConcurrency } from '@/lib/taskUtils';
import type { Language, TranslationKey } from '@/i18n/translations';

const CARD_STORAGE_KEY = 'pho_active_card_key';
const CARD_INFO_STORAGE_KEY = 'pho_cached_card_info';
const SAVED_CARDS_STORAGE_KEY = 'pho_saved_cards_v1';
const SELECTION_STORAGE_KEY = 'pho_card_selection_v1';

interface UseCardSessionOptions {
  lang: Language;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  pushToast: (message: string, variant?: 'info' | 'success' | 'error') => void;
  onWorkspaceActivated: (
    selection: CardSelection,
    cards: SavedCardEntry[],
    isRestoreFromCache: boolean
  ) => void;
  onCardCleared: () => void;
}

export interface AddCardsResult {
  added: number;
  failed: number;
  skipped: number;
  failedKeys: Array<{ key: string; error: string }>;
}

function readStoredCards(): { cards: SavedCardEntry[]; legacyKeyOnly: string | null } {
  try {
    const raw = localStorage.getItem(SAVED_CARDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid = parsed.filter(
          (item): item is SavedCardEntry =>
            Boolean(item && typeof item.cardKey === 'string' && item.cardInfo)
        );
        if (valid.length > 0) {
          return { cards: valid, legacyKeyOnly: null };
        }
      }
    }
  } catch {
    // ignore corrupted storage
  }

  const legacyKey = localStorage.getItem(CARD_STORAGE_KEY);
  if (!legacyKey) {
    return { cards: [], legacyKeyOnly: null };
  }

  const normalized = normalizeCardKeyInput(legacyKey);
  const legacyInfoRaw = localStorage.getItem(CARD_INFO_STORAGE_KEY);
  if (legacyInfoRaw) {
    try {
      const info = JSON.parse(legacyInfoRaw) as CardInfo;
      return {
        cards: [
          {
            cardKey: normalized,
            provider: info.provider || detectCdkProvider(normalized),
            cardInfo: info,
            addedAt: Date.now(),
          },
        ],
        legacyKeyOnly: null,
      };
    } catch {
      // fall through to re-verify legacy key
    }
  }

  return { cards: [], legacyKeyOnly: normalized };
}

function readStoredSelection(cards: SavedCardEntry[]): CardSelection {
  if (cards.length === 0) return 'all';
  if (cards.length === 1) return cards[0].cardKey;
  const saved = localStorage.getItem(SELECTION_STORAGE_KEY);
  if (saved === 'all') return 'all';
  if (saved && cards.some((c) => c.cardKey === saved)) {
    return saved;
  }
  return 'all';
}

function persistWorkspace(cards: SavedCardEntry[], selection: CardSelection): void {
  if (cards.length === 0) {
    localStorage.removeItem(SAVED_CARDS_STORAGE_KEY);
    localStorage.removeItem(SELECTION_STORAGE_KEY);
    localStorage.removeItem(CARD_STORAGE_KEY);
    localStorage.removeItem(CARD_INFO_STORAGE_KEY);
    return;
  }

  localStorage.setItem(SAVED_CARDS_STORAGE_KEY, JSON.stringify(cards));
  localStorage.setItem(SELECTION_STORAGE_KEY, selection);

  const primary =
    selection !== 'all'
      ? cards.find((c) => c.cardKey === selection) || cards[0]
      : cards[0];
  if (primary) {
    localStorage.setItem(CARD_STORAGE_KEY, primary.cardKey);
    localStorage.setItem(CARD_INFO_STORAGE_KEY, JSON.stringify(primary.cardInfo));
  }
}

export function useCardSession({
  lang,
  t,
  pushToast,
  onWorkspaceActivated,
  onCardCleared,
}: UseCardSessionOptions) {
  const [cdkInput, setCdkInput] = React.useState(
    () => localStorage.getItem(CARD_STORAGE_KEY) || ''
  );
  const [savedCards, setSavedCards] = React.useState<SavedCardEntry[]>([]);
  const [selection, setSelection] = React.useState<CardSelection>('all');
  const [verifying, setVerifying] = React.useState(false);

  const savedCardsRef = React.useRef(savedCards);
  const selectionRef = React.useRef(selection);
  const onWorkspaceActivatedRef = React.useRef(onWorkspaceActivated);
  savedCardsRef.current = savedCards;
  selectionRef.current = selection;
  onWorkspaceActivatedRef.current = onWorkspaceActivated;

  const formatErrorMessage = React.useCallback(
    (err: unknown) =>
      err instanceof ApiError
        ? localizeErrorCode(err.errorCode, err.message, lang)
        : err instanceof Error
        ? localizeUpstreamMessage(err.message, lang)
        : t('verify_failed'),
    [lang, t]
  );

  React.useEffect(() => {
    const { cards: restored, legacyKeyOnly } = readStoredCards();

    if (restored.length > 0) {
      const initialSelection = readStoredSelection(restored);
      setSavedCards(restored);
      setSelection(initialSelection);
      persistWorkspace(restored, initialSelection);
      onWorkspaceActivatedRef.current(initialSelection, restored, true);

      void runWithConcurrency(restored, 4, async (entry) => {
        try {
          const freshInfo = await api.verifyCard(entry.cardKey);
          return {
            ...entry,
            provider: freshInfo.provider || entry.provider,
            cardInfo: freshInfo,
          };
        } catch {
          return entry;
        }
      }).then((refreshedCards) => {
        setSavedCards((current) => {
          if (current.length === 0) return current;
          const byKey = new Map(refreshedCards.map((c) => [c.cardKey, c]));
          const next = current.map((item) => byKey.get(item.cardKey) || item);
          persistWorkspace(next, selectionRef.current);
          return next;
        });
      });
      return;
    }

    if (legacyKeyOnly) {
      setVerifying(true);
      api
        .verifyCard(legacyKeyOnly)
        .then((info) => {
          const entry: SavedCardEntry = {
            cardKey: legacyKeyOnly,
            provider: info.provider || detectCdkProvider(legacyKeyOnly),
            cardInfo: info,
            addedAt: Date.now(),
          };
          const nextCards = [entry];
          setSavedCards(nextCards);
          setSelection(legacyKeyOnly);
          persistWorkspace(nextCards, legacyKeyOnly);
          onWorkspaceActivatedRef.current(legacyKeyOnly, nextCards, false);
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : '';
          const isTransient =
            msg.includes('Gioi han') || msg.includes('429') || msg.includes('502');
          if (!isTransient) {
            localStorage.removeItem(CARD_STORAGE_KEY);
            localStorage.removeItem(CARD_INFO_STORAGE_KEY);
          }
        })
        .finally(() => setVerifying(false));
    }
  }, []);

  const isAllCardsMode = savedCards.length > 1 && selection === 'all';
  const selectedCard = React.useMemo(() => {
    if (savedCards.length === 0) return null;
    if (isAllCardsMode) return null;
    return savedCards.find((c) => c.cardKey === selection) || savedCards[0] || null;
  }, [savedCards, isAllCardsMode, selection]);

  const activeCardKey = selectedCard?.cardKey ?? null;
  const cardInfo = selectedCard?.cardInfo ?? null;
  const activeProvider: CdkProvider =
    selectedCard?.provider || detectCdkProvider(activeCardKey || '');
  const isG3m = activeProvider === 'g3m';

  const selectCard = React.useCallback((nextSelection: CardSelection) => {
    const cards = savedCardsRef.current;
    const resolved: CardSelection =
      cards.length <= 1
        ? cards[0]?.cardKey || 'all'
        : nextSelection === 'all'
        ? 'all'
        : cards.some((c) => c.cardKey === nextSelection)
        ? nextSelection
        : 'all';
    setSelection(resolved);
    persistWorkspace(cards, resolved);
  }, []);

  const commitVerifiedEntries = React.useCallback(
    (
      verifiedEntries: SavedCardEntry[],
      failedCount: number,
      preferSelection: 'all' | 'last'
    ) => {
      const existing = savedCardsRef.current;
      const byKey = new Map(existing.map((c) => [c.cardKey, c]));
      for (const entry of verifiedEntries) {
        const prev = byKey.get(entry.cardKey);
        byKey.set(entry.cardKey, {
          ...entry,
          addedAt: prev?.addedAt ?? entry.addedAt,
        });
      }
      const nextCards = Array.from(byKey.values());
      const nextSelection: CardSelection =
        nextCards.length === 1
          ? nextCards[0].cardKey
          : preferSelection === 'all'
          ? 'all'
          : verifiedEntries[verifiedEntries.length - 1]?.cardKey || 'all';

      setSavedCards(nextCards);
      setSelection(nextSelection);
      persistWorkspace(nextCards, nextSelection);
      if (verifiedEntries.length === 1) {
        setCdkInput(verifiedEntries[0].cardKey);
      }
      onWorkspaceActivated(nextSelection, nextCards, false);

      if (verifiedEntries.length === 1 && failedCount === 0) {
        const info = verifiedEntries[0].cardInfo;
        pushToast(
          info.is_used_up
            ? localizeUpstreamMessage(info.message, lang) ||
                `${info.masked_key} (0 / ${info.total_quota})`
            : `${t('verify_card')}: ${info.masked_key}`,
          info.is_used_up ? 'info' : 'success'
        );
      } else if (failedCount > 0) {
        pushToast(
          t('added_cards_partial_toast', {
            added: verifiedEntries.length,
            failed: failedCount,
          }),
          'info'
        );
      } else {
        pushToast(
          t('added_cards_toast', { count: verifiedEntries.length }),
          'success'
        );
      }
    },
    [lang, onWorkspaceActivated, pushToast, t]
  );

  const prepareVerifyCard = React.useCallback(
    async (overrideInput?: string): Promise<() => void> => {
      const keys = parseCardKeysInput(overrideInput ?? cdkInput);
      if (keys.length === 0) {
        throw new Error('EMPTY_CARD_KEY');
      }

      setVerifying(true);
      try {
        const outcomes = await runWithConcurrency(keys, 4, async (key) => {
          try {
            const info = await api.verifyCard(key);
            return {
              ok: true as const,
              entry: {
                cardKey: key,
                provider: info.provider || detectCdkProvider(key),
                cardInfo: info,
                addedAt: Date.now(),
              },
            };
          } catch (err) {
            return { ok: false as const, key, err };
          }
        });

        const verifiedEntries = outcomes
          .filter((o): o is { ok: true; entry: SavedCardEntry } => o.ok)
          .map((o) => o.entry);
        const failures = outcomes.filter(
          (o): o is { ok: false; key: string; err: unknown } => !o.ok
        );

        if (verifiedEntries.length === 0) {
          const firstErr = failures[0]?.err;
          pushToast(formatErrorMessage(firstErr), 'error');
          throw firstErr instanceof Error ? firstErr : new Error('VERIFY_FAILED');
        }

        const preferSelection = keys.length > 1 ? 'all' : 'last';
        return () =>
          commitVerifiedEntries(verifiedEntries, failures.length, preferSelection);
      } finally {
        setVerifying(false);
      }
    },
    [cdkInput, commitVerifiedEntries, formatErrorMessage, pushToast]
  );

  const verifyCard = React.useCallback(
    async (overrideInput?: string) => {
      const keys = parseCardKeysInput(overrideInput ?? cdkInput);
      if (keys.length === 0) return;
      try {
        const commit = await prepareVerifyCard(overrideInput);
        commit();
      } catch {
        // Error toast already pushed inside prepareVerifyCard
      }
    },
    [cdkInput, prepareVerifyCard]
  );

  const addCards = React.useCallback(
    async (rawInput: string): Promise<AddCardsResult> => {
      const keys = parseCardKeysInput(rawInput);
      if (keys.length === 0) {
        return { added: 0, failed: 0, skipped: 0, failedKeys: [] };
      }

      const existingKeys = new Set(savedCardsRef.current.map((c) => c.cardKey));
      const newKeys = keys.filter((k) => !existingKeys.has(k));
      const skipped = keys.length - newKeys.length;

      if (newKeys.length === 0) {
        pushToast(t('all_cards_already_added'), 'info');
        return { added: 0, failed: 0, skipped, failedKeys: [] };
      }

      const outcomes = await runWithConcurrency(newKeys, 4, async (key) => {
        try {
          const info = await api.verifyCard(key);
          return {
            ok: true as const,
            entry: {
              cardKey: key,
              provider: info.provider || detectCdkProvider(key),
              cardInfo: info,
              addedAt: Date.now(),
            },
          };
        } catch (err) {
          return {
            ok: false as const,
            key,
            error: formatErrorMessage(err),
          };
        }
      });

      const verifiedEntries = outcomes
        .filter((o): o is { ok: true; entry: SavedCardEntry } => o.ok)
        .map((o) => o.entry);
      const failedKeys = outcomes
        .filter((o): o is { ok: false; key: string; error: string } => !o.ok)
        .map(({ key, error }) => ({ key, error }));

      if (verifiedEntries.length > 0) {
        const nextCards = [...savedCardsRef.current, ...verifiedEntries];
        const nextSelection: CardSelection =
          nextCards.length > 1 ? 'all' : nextCards[0].cardKey;
        setSavedCards(nextCards);
        setSelection(nextSelection);
        persistWorkspace(nextCards, nextSelection);
        onWorkspaceActivated(nextSelection, nextCards, false);

        if (failedKeys.length > 0) {
          pushToast(
            t('added_cards_partial_toast', {
              added: verifiedEntries.length,
              failed: failedKeys.length,
            }),
            'info'
          );
        } else {
          pushToast(
            t('added_cards_toast', { count: verifiedEntries.length }),
            'success'
          );
        }
      } else if (failedKeys.length > 0) {
        pushToast(failedKeys[0].error || t('verify_failed'), 'error');
      }

      return {
        added: verifiedEntries.length,
        failed: failedKeys.length,
        skipped,
        failedKeys,
      };
    },
    [formatErrorMessage, onWorkspaceActivated, pushToast, t]
  );

  const removeCard = React.useCallback(
    (cardKey: string) => {
      const current = savedCardsRef.current;
      const target = current.find((c) => c.cardKey === cardKey);
      const nextCards = current.filter((c) => c.cardKey !== cardKey);

      if (nextCards.length === 0) {
        setSavedCards([]);
        setSelection('all');
        persistWorkspace([], 'all');
        onCardCleared();
        return;
      }

      const nextSelection: CardSelection =
        nextCards.length === 1
          ? nextCards[0].cardKey
          : selectionRef.current === cardKey
          ? 'all'
          : selectionRef.current;

      setSavedCards(nextCards);
      setSelection(nextSelection);
      persistWorkspace(nextCards, nextSelection);

      if (target) {
        pushToast(
          t('removed_card_toast', { card: target.cardInfo.masked_key }),
          'info'
        );
      }
    },
    [onCardCleared, pushToast, t]
  );

  const changeCard = React.useCallback(() => {
    setSavedCards([]);
    setSelection('all');
    persistWorkspace([], 'all');
    onCardCleared();
  }, [onCardCleared]);

  const updateCardInfo = React.useCallback(
    (info: CardInfo, targetKey?: string) => {
      const key = targetKey || activeCardKey;
      if (!key) return;
      setSavedCards((prev) => {
        const next = prev.map((entry) =>
          entry.cardKey === key
            ? {
                ...entry,
                provider: info.provider || entry.provider,
                cardInfo: info,
              }
            : entry
        );
        persistWorkspace(next, selectionRef.current);
        return next;
      });
    },
    [activeCardKey]
  );

  const switchActiveKey = React.useCallback(
    (nextKey: string, info: CardInfo, oldKey?: string) => {
      const replaceKey = oldKey || activeCardKey;
      setSavedCards((prev) => {
        const next = prev.map((entry) =>
          entry.cardKey === replaceKey
            ? {
                cardKey: nextKey,
                provider: info.provider || detectCdkProvider(nextKey),
                cardInfo: info,
                addedAt: entry.addedAt,
              }
            : entry
        );
        const nextSelection: CardSelection =
          selectionRef.current === replaceKey ? nextKey : selectionRef.current;
        setSelection(nextSelection);
        persistWorkspace(next, nextSelection);
        return next;
      });
      setCdkInput(nextKey);
    },
    [activeCardKey]
  );

  return {
    cdkInput,
    setCdkInput,
    savedCards,
    selection,
    isAllCardsMode,
    selectedCard,
    activeCardKey,
    cardInfo,
    verifying,
    activeProvider,
    isG3m,
    selectCard,
    verifyCard,
    prepareVerifyCard,
    addCards,
    removeCard,
    changeCard,
    updateCardInfo,
    switchActiveKey,
  };
}
