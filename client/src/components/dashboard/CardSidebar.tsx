import * as React from 'react';
import {
  Plus,
  RefreshCw,
  LayoutList,
  PlusSquare,
  LogOut,
  SlidersHorizontal,
  ListChecks,
  Layers,
  X,
  Trash2,
} from 'lucide-react';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLanguage } from '@/contexts/LanguageContext';
import type {
  CardInfo,
  CardSelection,
  SavedCardEntry,
  WorkspaceTab,
} from '@/lib/api';
import { formatQuotaFromUnits } from '@/lib/taskUtils';
import { cn } from '@/lib/utils';

interface CardSidebarProps {
  savedCards: SavedCardEntry[];
  selection: CardSelection;
  isAllCardsMode: boolean;
  cardInfo: CardInfo | null;
  isG3m: boolean;
  refreshing: boolean;
  isDashboardLoading: boolean;
  totalTaskCount: number;
  activeCountByCard: Record<string, number>;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onSelectCard: (selection: CardSelection) => void;
  onRemoveCard: (cardKey: string) => void;
  onOpenAddCards: () => void;
  onOpenChangeCard: () => void;
  onOpenRecharge: () => void;
  onOpenBatchCheck?: () => void;
  onRefreshQuota: () => void;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = React.useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 1024px)').matches
      : true
  );

  React.useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isDesktop;
}

export const CardSidebar = React.memo(function CardSidebar({
  savedCards,
  selection,
  isAllCardsMode,
  cardInfo,
  isG3m,
  refreshing,
  isDashboardLoading,
  totalTaskCount,
  activeCountByCard,
  activeTab,
  onSelectTab,
  onSelectCard,
  onRemoveCard,
  onOpenAddCards,
  onOpenChangeCard,
  onOpenRecharge,
  onOpenBatchCheck,
  onRefreshQuota,
}: CardSidebarProps) {
  const { t } = useLanguage();
  const isDesktop = useIsDesktop();
  const isMultiCard = savedCards.length > 1;

  const aggregateStats = React.useMemo(() => {
    let remainingUnits = 0;
    let totalUnits = 0;
    let activeTasks = 0;
    let hasG3m = false;
    for (const entry of savedCards) {
      remainingUnits += Number(entry.cardInfo.remaining_quota_units || 0);
      totalUnits += Number(entry.cardInfo.total_quota_units || 0);
      activeTasks += activeCountByCard[entry.cardKey] || 0;
      if (entry.provider === 'g3m') hasG3m = true;
    }
    return { remainingUnits, totalUnits, activeTasks, hasG3m };
  }, [savedCards, activeCountByCard]);

  const displayRemainingText = isAllCardsMode
    ? formatQuotaFromUnits(aggregateStats.remainingUnits)
    : cardInfo?.remaining_quota ?? '0';
  const displayTotalText = isAllCardsMode
    ? formatQuotaFromUnits(aggregateStats.totalUnits)
    : cardInfo?.total_quota ?? '0';
  const displayRemainingUnits = isAllCardsMode
    ? aggregateStats.remainingUnits
    : cardInfo?.remaining_quota_units ?? 0;
  const displayTotalUnits = isAllCardsMode
    ? aggregateStats.totalUnits
    : cardInfo?.total_quota_units ?? 0;

  const quotaPct =
    displayTotalUnits > 0
      ? Math.min(
          100,
          Math.round((displayRemainingUnits / displayTotalUnits) * 100)
        )
      : 0;

  return (
    <aside className="lg:sticky lg:top-20 lg:col-span-3">
      <Card>
        <div className="overflow-hidden rounded-[inherit]">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-900/10 bg-slate-900/[0.03] px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
            {isMultiCard ? (
              <>
                <div className="flex min-w-0 items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-300" />
                  <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {t('saved_cards_label', { count: savedCards.length })}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="neutral"
                    size="sm"
                    pull={false}
                    onClick={onOpenAddCards}
                    className="!h-7 !px-2 text-[11px]"
                    title={t('add_cards_btn')}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    variant="neutral"
                    size="sm"
                    pull={false}
                    onClick={onOpenChangeCard}
                    className="!h-7 !px-2 text-[11px]"
                    title={t('clear_all_cards')}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </>
            ) : (
              <>
                <div className="flex min-w-0 items-center gap-1.5">
                  <Badge
                    variant="default"
                    className="shrink-0 px-2 py-0.5 font-mono text-[10px]"
                  >
                    {isG3m ? 'G3M' : 'P3M'}
                  </Badge>
                  <span className="truncate font-mono text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                    {cardInfo?.masked_key}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="neutral"
                  size="sm"
                  pull={false}
                  onClick={onOpenChangeCard}
                  className="!h-7 !px-2.5 text-[11px]"
                >
                  <LogOut className="h-3 w-3" />
                  <span>{t('change_card')}</span>
                </Button>
              </>
            )}
          </div>

          {/* Multi-card switcher */}
          {isMultiCard && (
            <div className="border-b border-slate-900/10 p-2.5 dark:border-white/10">
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => onSelectCard('all')}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition-colors',
                    isAllCardsMode
                      ? 'border-sky-500/35 bg-sky-500/14 font-bold text-slate-950 dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-white'
                      : 'border-transparent text-slate-700 hover:bg-slate-900/[0.04] dark:text-white/75 dark:hover:bg-white/[0.05]'
                  )}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-300" />
                    <span className="truncate">{t('all_cards')}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {aggregateStats.activeTasks > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 dark:bg-sky-400/20 dark:text-sky-200">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500 dark:bg-sky-300" />
                        {aggregateStats.activeTasks}
                      </span>
                    )}
                    <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-white/55">
                      {formatQuotaFromUnits(aggregateStats.remainingUnits)}
                    </span>
                  </span>
                </button>

                <div className="max-h-52 space-y-1 overflow-y-auto pr-0.5">
                  {savedCards.map((entry) => {
                    const isSelected = !isAllCardsMode && selection === entry.cardKey;
                    const activeCount = activeCountByCard[entry.cardKey] || 0;
                    return (
                      <div
                        key={entry.cardKey}
                        className={cn(
                          'group flex items-center gap-1 rounded-xl border px-2 py-1.5 transition-colors',
                          isSelected
                            ? 'border-sky-500/35 bg-sky-500/14 dark:border-sky-400/35 dark:bg-sky-500/20'
                            : 'border-transparent hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05]'
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectCard(entry.cardKey)}
                          className="flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-1.5 text-left"
                        >
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span
                              className={cn(
                                'shrink-0 rounded px-1 py-0.5 font-mono text-[9px] font-bold uppercase',
                                entry.provider === 'g3m'
                                  ? 'bg-sky-500/15 text-sky-700 dark:bg-sky-400/20 dark:text-sky-200'
                                  : 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200'
                              )}
                            >
                              {entry.provider === 'g3m' ? 'G3M' : 'P3M'}
                            </span>
                            <span
                              className={cn(
                                'truncate font-mono text-[11px]',
                                isSelected
                                  ? 'font-bold text-slate-950 dark:text-white'
                                  : 'font-semibold text-slate-700 dark:text-white/80'
                              )}
                            >
                              {entry.cardInfo.masked_key}
                            </span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1">
                            {activeCount > 0 && (
                              <span
                                className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-700 dark:bg-sky-400/20 dark:text-sky-200"
                                title={t('active_count_short', {
                                  count: activeCount,
                                })}
                              >
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500 dark:bg-sky-300" />
                                {activeCount}
                              </span>
                            )}
                            <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-white/55">
                              {entry.cardInfo.remaining_quota}/{entry.cardInfo.total_quota}
                            </span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveCard(entry.cardKey);
                          }}
                          aria-label={t('remove_card_aria')}
                          title={t('remove_card_aria')}
                          className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 opacity-65 transition-colors hover:bg-rose-500/15 hover:text-rose-600 hover:opacity-100 dark:text-white/40 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Quota & quick actions */}
          <div className="space-y-3.5 p-4">
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-white/55">
                  {t('remaining_quota')}
                </span>
                {refreshing ? (
                  <Skeleton className="h-6 w-14" />
                ) : (
                  <span className="font-mono text-lg font-bold text-slate-900 sm:text-xl dark:text-white">
                    {displayRemainingText}{' '}
                    <span className="text-xs font-semibold text-slate-500 dark:text-white/55">
                      / {displayTotalText}
                    </span>
                  </span>
                )}
              </div>
              {refreshing ? (
                <Skeleton className="h-2.5 w-full rounded-full" />
              ) : (
                <div className="h-2.5 w-full overflow-hidden rounded-full border border-slate-900/10 bg-slate-900/[0.06] dark:border-white/12 dark:bg-white/[0.06]">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all duration-300',
                      quotaPct > 0
                        ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 shadow-[0_0_12px_rgba(16,185,129,0.35)] dark:from-emerald-400 dark:to-cyan-400 dark:shadow-[0_0_12px_rgba(52,211,153,0.45)]'
                        : 'bg-rose-500'
                    )}
                    style={{ width: `${quotaPct}%` }}
                  />
                </div>
              )}
            </div>

            {isAllCardsMode ? (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="yellow"
                  size="sm"
                  onClick={onOpenAddCards}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t('add_cards_btn')}</span>
                </Button>
                <Button
                  type="button"
                  variant="neutral"
                  size="sm"
                  disabled={refreshing}
                  onClick={onRefreshQuota}
                >
                  <RefreshCw
                    className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')}
                  />
                  <span>{t('refresh')}</span>
                </Button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="yellow"
                    size="sm"
                    onClick={onOpenRecharge}
                  >
                    {isG3m ? (
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>{isG3m ? t('cdk_manage_btn') : t('recharge')}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="neutral"
                    size="sm"
                    disabled={refreshing}
                    onClick={onRefreshQuota}
                  >
                    <RefreshCw
                      className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')}
                    />
                    <span>{t('refresh')}</span>
                  </Button>
                </div>

                {!isMultiCard && (
                  <Button
                    type="button"
                    variant="neutral"
                    size="sm"
                    onClick={onOpenAddCards}
                    className="w-full"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>{t('add_cards_btn')}</span>
                  </Button>
                )}
              </>
            )}

            {(isG3m || (isAllCardsMode && aggregateStats.hasG3m)) &&
              onOpenBatchCheck && (
                <Button
                  type="button"
                  variant="neutral"
                  size="sm"
                  onClick={onOpenBatchCheck}
                  className="w-full"
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  <span>{t('batch_check_btn')}</span>
                </Button>
              )}
          </div>

          {/* Workspace navigation */}
          <div className="border-t border-slate-900/10 p-3 dark:border-white/10">
            <GlassTabs<WorkspaceTab>
              aria-label="Workspace navigation"
              orientation={isDesktop ? 'vertical' : 'horizontal'}
              size="lg"
              value={activeTab}
              onValueChange={onSelectTab}
              highlightClassName="bg-white shadow-sm border border-slate-900/8 dark:bg-sky-500/30 dark:border-sky-300/30 dark:shadow-none"
              className={cn(
                'w-full border border-slate-900/10 !bg-slate-900/[0.04] dark:border-white/10 dark:!bg-white/[0.04]',
                !isDesktop && '*:flex-1'
              )}
              options={[
                {
                  value: 'tasks',
                  icon: <LayoutList className="h-4 w-4 shrink-0" />,
                  label: (
                    <span className="inline-flex items-center gap-2">
                      <span className="truncate">{t('nav_tasks')}</span>
                      {isDashboardLoading ? (
                        <Skeleton className="h-4 w-6 rounded-full" />
                      ) : (
                        <span className="rounded-full border border-slate-900/12 bg-slate-900/[0.06] px-1.5 py-0.5 font-mono text-[10px] leading-none text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-white/90">
                          {totalTaskCount}
                        </span>
                      )}
                    </span>
                  ),
                },
                {
                  value: 'create',
                  icon: <PlusSquare className="h-4 w-4 shrink-0" />,
                  label: t('nav_create'),
                },
              ]}
            />
          </div>
        </div>
      </Card>
    </aside>
  );
});
