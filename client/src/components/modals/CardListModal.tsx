import * as React from 'react';
import { Layers, Plus, Trash2, X } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';
import type { CardSelection, CardTaskStats, SavedCardEntry } from '@/lib/api';
import { formatQuotaFromUnits } from '@/lib/taskUtils';
import { cn } from '@/lib/utils';

interface CardListModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  savedCards: SavedCardEntry[];
  selection: CardSelection;
  isAllCardsMode: boolean;
  taskStatsByCard: Record<string, CardTaskStats>;
  onSelectCard: (selection: CardSelection) => void;
  onRemoveCard: (cardKey: string) => void;
  onOpenAddCards: () => void;
  onOpenClearAll: () => void;
}

function formatCleanQuota(units: number): string {
  return formatQuotaFromUnits(units).replace(/\.0$/, '');
}

export function CardListModal({
  open,
  onOpenChange,
  savedCards,
  selection,
  isAllCardsMode,
  taskStatsByCard,
  onSelectCard,
  onRemoveCard,
  onOpenAddCards,
  onOpenClearAll,
}: CardListModalProps) {
  const { t } = useLanguage();

  const aggregateStats = React.useMemo(() => {
    let remainingUnits = 0;
    let totalUnits = 0;
    let activeTasks = 0;
    for (const entry of savedCards) {
      remainingUnits += Number(entry.cardInfo.remaining_quota_units || 0);
      totalUnits += Number(entry.cardInfo.total_quota_units || 0);
      activeTasks += taskStatsByCard[entry.cardKey]?.active || 0;
    }
    return { remainingUnits, totalUnits, activeTasks };
  }, [savedCards, taskStatsByCard]);

  // Push cards with active tasks to the top while preserving original order otherwise
  const sortedCards = React.useMemo(() => {
    return [...savedCards].sort((a, b) => {
      const aActive = (taskStatsByCard[a.cardKey]?.active || 0) > 0 ? 1 : 0;
      const bActive = (taskStatsByCard[b.cardKey]?.active || 0) > 0 ? 1 : 0;
      return bActive - aActive;
    });
  }, [savedCards, taskStatsByCard]);

  const handlePick = (next: CardSelection) => {
    onSelectCard(next);
    onOpenChange(false);
  };

  const renderCardBadge = (entry: SavedCardEntry) => {
    const stats = taskStatsByCard[entry.cardKey];
    const hasQuota = entry.cardInfo.remaining_quota_units > 0;

    if (stats && stats.active > 0) {
      return (
        <Badge variant="default" className="shrink-0 px-2 py-0.5 text-[11px]">
          {stats.active > 1
            ? `${t('card_status_running')} (${stats.active})`
            : t('card_status_running')}
        </Badge>
      );
    }
    if (stats && stats.failed > 0) {
      return (
        <Badge variant="red" className="shrink-0 px-2 py-0.5 text-[11px]">
          {stats.failed > 1
            ? `${t('card_status_failed')} (${stats.failed})`
            : t('card_status_failed')}
        </Badge>
      );
    }
    if (stats && stats.success > 0) {
      return (
        <Badge variant="lime" className="shrink-0 px-2 py-0.5 text-[11px]">
          {t('card_status_done')}
        </Badge>
      );
    }
    if (hasQuota) {
      return (
        <Badge variant="neutral" className="shrink-0 px-2 py-0.5 text-[11px]">
          {t('card_status_ready')}
        </Badge>
      );
    }
    return null;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-sky-600 dark:text-sky-300" />
            <span>{t('saved_cards_label', { count: savedCards.length })}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-2.5">
          {/* All Cards summary tile */}
          <button
            type="button"
            onClick={() => handlePick('all')}
            className={cn(
              'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition-all',
              isAllCardsMode
                ? 'border-sky-500/45 bg-sky-500/14 text-slate-950 dark:border-sky-400/45 dark:bg-sky-500/22 dark:text-white'
                : 'border-slate-900/10 bg-white/75 text-slate-800 hover:border-slate-900/20 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-white/85 dark:hover:border-white/20 dark:hover:bg-white/[0.07]'
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Layers className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-300" />
              <span
                className={cn(
                  'truncate text-sm',
                  isAllCardsMode ? 'font-bold' : 'font-semibold'
                )}
              >
                {t('all_cards')}
              </span>
              {aggregateStats.activeTasks > 0 && (
                <Badge
                  variant="default"
                  className="shrink-0 px-2 py-0.5 text-[11px]"
                >
                  {aggregateStats.activeTasks > 1
                    ? `${t('card_status_running')} (${aggregateStats.activeTasks})`
                    : t('card_status_running')}
                </Badge>
              )}
            </span>

            <span
              className={cn(
                'shrink-0 font-mono text-xs font-semibold',
                aggregateStats.remainingUnits > 0
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-400 dark:text-white/45'
              )}
            >
              {formatCleanQuota(aggregateStats.remainingUnits)}/
              {formatCleanQuota(aggregateStats.totalUnits)}
            </span>
          </button>

          {/* Individual card tiles */}
          <div className="max-h-[45dvh] space-y-1.5 overflow-y-auto pr-0.5">
            {sortedCards.map((entry) => {
              const isSelected = !isAllCardsMode && selection === entry.cardKey;
              const hasQuota = entry.cardInfo.remaining_quota_units > 0;
              const masked = entry.cardInfo.masked_key;

              return (
                <div
                  key={entry.cardKey}
                  role="button"
                  tabIndex={0}
                  onClick={() => handlePick(entry.cardKey)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handlePick(entry.cardKey);
                    }
                  }}
                  className={cn(
                    'group flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF]',
                    isSelected
                      ? 'border-sky-500/45 bg-sky-500/14 dark:border-sky-400/45 dark:bg-sky-500/22'
                      : 'border-slate-900/10 bg-white/75 hover:border-slate-900/20 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-white/20 dark:hover:bg-white/[0.07]'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={cn(
                        'truncate font-mono text-xs sm:text-sm',
                        isSelected
                          ? 'font-bold text-slate-950 dark:text-white'
                          : 'font-semibold text-slate-800 dark:text-white/90'
                      )}
                    >
                      {masked}
                    </span>
                    {renderCardBadge(entry)}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={cn(
                        'font-mono text-xs font-semibold',
                        hasQuota
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-400 dark:text-white/45'
                      )}
                    >
                      {entry.cardInfo.remaining_quota}/
                      {entry.cardInfo.total_quota}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveCard(entry.cardKey);
                      }}
                      aria-label={t('remove_card_aria')}
                      title={t('remove_card_aria')}
                      className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-600 dark:text-white/40 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer actions */}
        <div className="grid grid-cols-2 gap-2.5 border-t border-slate-900/10 pt-3 dark:border-white/10">
          <Button
            type="button"
            variant="yellow"
            size="default"
            onClick={() => {
              onOpenChange(false);
              onOpenAddCards();
            }}
            className="w-full"
          >
            <Plus className="h-4 w-4" />
            <span>{t('add_cards_btn')}</span>
          </Button>
          <Button
            type="button"
            variant="neutral"
            size="default"
            onClick={() => {
              onOpenChange(false);
              onOpenClearAll();
            }}
            className="w-full text-rose-600 hover:text-rose-700 dark:text-rose-300 dark:hover:text-rose-200"
          >
            <Trash2 className="h-4 w-4" />
            <span>{t('clear_all_cards')}</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
