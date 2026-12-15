import * as React from 'react';
import {
  api,
  ApiError,
  detectCdkProvider,
  normalizeCardKeyInput,
  type CardInfo,
  type CdkProvider,
} from '@/lib/api';
import { localizeErrorCode, localizeUpstreamMessage } from '@/lib/localize';
import type { Language, TranslationKey } from '@/i18n/translations';

const CARD_STORAGE_KEY = 'pho_active_card_key';
const CARD_INFO_STORAGE_KEY = 'pho_cached_card_info';

interface UseCardSessionOptions {
  lang: Language;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  pushToast: (message: string, variant?: 'info' | 'success' | 'error') => void;
  onCardActivated: (info: CardInfo, isRestoreFromCache: boolean) => void;
  onCardCleared: () => void;
}

export function useCardSession({
  lang,
  t,
  pushToast,
  onCardActivated,
  onCardCleared,
}: UseCardSessionOptions) {
  const [cdkInput, setCdkInput] = React.useState(
    () => localStorage.getItem(CARD_STORAGE_KEY) || ''
  );
  const [activeCardKey, setActiveCardKey] = React.useState<string | null>(null);
  const [cardInfo, setCardInfo] = React.useState<CardInfo | null>(null);
  const [verifying, setVerifying] = React.useState(false);

  const onCardActivatedRef = React.useRef(onCardActivated);
  onCardActivatedRef.current = onCardActivated;

  React.useEffect(() => {
    const saved = localStorage.getItem(CARD_STORAGE_KEY);
    if (!saved) return;

    const normalized = normalizeCardKeyInput(saved);
    const cachedRaw = localStorage.getItem(CARD_INFO_STORAGE_KEY);
    if (cachedRaw) {
      try {
        const cached = JSON.parse(cachedRaw) as CardInfo;
        onCardActivatedRef.current(cached, true);
        setActiveCardKey(normalized);
        setCardInfo(cached);
      } catch {
        // ignore corrupted cache
      }
    }

    setVerifying(!cachedRaw);
    api
      .verifyCard(normalized)
      .then((info) => {
        localStorage.setItem(CARD_INFO_STORAGE_KEY, JSON.stringify(info));
        if (!cachedRaw) {
          onCardActivatedRef.current(info, false);
        }
        setActiveCardKey(normalized);
        setCardInfo(info);
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : '';
        const isTransient =
          msg.includes('Gioi han') || msg.includes('429') || msg.includes('502');
        if (!isTransient && !cachedRaw) {
          localStorage.removeItem(CARD_STORAGE_KEY);
          localStorage.removeItem(CARD_INFO_STORAGE_KEY);
        }
      })
      .finally(() => setVerifying(false));
  }, []);

  const activeProvider: CdkProvider =
    cardInfo?.provider || detectCdkProvider(activeCardKey || '');
  const isG3m = activeProvider === 'g3m';

  const commitVerifiedCard = React.useCallback(
    (key: string, info: CardInfo) => {
      localStorage.setItem(CARD_STORAGE_KEY, key);
      localStorage.setItem(CARD_INFO_STORAGE_KEY, JSON.stringify(info));
      onCardActivated(info, false);
      setCdkInput(key);
      setActiveCardKey(key);
      setCardInfo(info);
      pushToast(
        info.is_used_up
          ? localizeUpstreamMessage(info.message, lang) ||
              `${info.masked_key} (0 / ${info.total_quota})`
          : `${t('verify_card')}: ${info.masked_key}`,
        info.is_used_up ? 'info' : 'success'
      );
    },
    [lang, onCardActivated, pushToast, t]
  );

  const prepareVerifyCard = React.useCallback(
    async (overrideKey?: string): Promise<() => void> => {
      const key = normalizeCardKeyInput(overrideKey ?? cdkInput);
      if (!key) {
        throw new Error('EMPTY_CARD_KEY');
      }
      setVerifying(true);
      try {
        const info = await api.verifyCard(key);
        return () => commitVerifiedCard(key, info);
      } catch (err) {
        pushToast(
          err instanceof ApiError
            ? localizeErrorCode(err.errorCode, err.message, lang)
            : err instanceof Error
            ? localizeUpstreamMessage(err.message, lang)
            : t('verify_failed'),
          'error'
        );
        throw err;
      } finally {
        setVerifying(false);
      }
    },
    [cdkInput, commitVerifiedCard, lang, pushToast, t]
  );

  const verifyCard = React.useCallback(
    async (overrideKey?: string) => {
      const key = normalizeCardKeyInput(overrideKey ?? cdkInput);
      if (!key) return;
      try {
        const commit = await prepareVerifyCard(key);
        commit();
      } catch {
        // Error toast already pushed inside prepareVerifyCard
      }
    },
    [cdkInput, prepareVerifyCard]
  );

  const changeCard = React.useCallback(() => {
    localStorage.removeItem(CARD_STORAGE_KEY);
    localStorage.removeItem(CARD_INFO_STORAGE_KEY);
    setActiveCardKey(null);
    setCardInfo(null);
    onCardCleared();
  }, [onCardCleared]);

  const updateCardInfo = React.useCallback((info: CardInfo) => {
    localStorage.setItem(CARD_INFO_STORAGE_KEY, JSON.stringify(info));
    setCardInfo(info);
  }, []);

  const switchActiveKey = React.useCallback((nextKey: string, info: CardInfo) => {
    localStorage.setItem(CARD_STORAGE_KEY, nextKey);
    localStorage.setItem(CARD_INFO_STORAGE_KEY, JSON.stringify(info));
    setCdkInput(nextKey);
    setActiveCardKey(nextKey);
    setCardInfo(info);
  }, []);

  return {
    cdkInput,
    setCdkInput,
    activeCardKey,
    cardInfo,
    verifying,
    activeProvider,
    isG3m,
    verifyCard,
    prepareVerifyCard,
    changeCard,
    updateCardInfo,
    switchActiveKey,
  };
}
