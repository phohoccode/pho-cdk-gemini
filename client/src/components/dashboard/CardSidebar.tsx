import * as React from 'react';
import {
  Plus,
  RefreshCw,
  LayoutList,
  PlusSquare,
  LogOut,
  Layers,
  ChevronDown,
} from 'lucide-react';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLanguage } from '@/contexts/LanguageContext';
import type {
  CardInfo,
  CardTaskStats,
  SavedCardEntry,
  WorkspaceTab,
} from '@/lib/api';
import { formatQuotaFromUnits } from '@/lib/taskUtils';
import { cn } from '@/lib/utils';

interface CardSidebarProps {
  savedCards: SavedCardEntry[];
  isAllCardsMode: boolean;
  cardInfo: CardInfo | null;
  isG3m: boolean;
  refreshing: boolean;
  isDashboardLoading: boolean;
  totalTaskCount: number;
  taskStatsByCard: Record<string, CardTaskStats>;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenCardList: () => void;
  onOpenAddCards: () => void;
  onOpenChangeCard: () => void;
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
  isAllCardsMode,
  cardInfo,
  isG3m,
  refreshing,
  isDashboardLoading,
  totalTaskCount,
  taskStatsByCard,
  activeTab,
  onSelectTab,
  onOpenCardList,
  onOpenAddCards,
  onOpenChangeCard,
  onRefreshQuota,
}: CardSidebarProps) {
  const { t } = useLanguage();
  const isDesktop = useIsDesktop();
  const isMultiCard = savedCards.length > 1;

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

  const formatCleanQuota = (units: number): string =>
    formatQuotaFromUnits(units).replace(/\.0$/, '');

  const displayRemainingText = isAllCardsMode
    ? formatCleanQuota(aggregateStats.remainingUnits)
    : cardInfo?.remaining_quota ?? '0';
  const displayTotalText = isAllCardsMode
    ? formatCleanQuota(aggregateStats.totalUnits)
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
          {isMultiCard ? (
            <button
              type="button"
              onClick={onOpenCardList}
              className={cn(
                'flex w-full cursor-pointer items-center justify-between gap-2 border-b border-slate-900/10 px-3.5 py-3 text-left transition-colors sm:px-4 sm:py-3.5 dark:border-white/10',
                aggregateStats.activeTasks > 0
                  ? 'bg-sky-500/[0.08] hover:bg-sky-500/[0.13] dark:bg-sky-500/12 dark:hover:bg-sky-500/18'
                  : 'bg-slate-900/[0.03] hover:bg-slate-900/[0.06] dark:bg-white/[0.04] dark:hover:bg-white/[0.07]'
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <Layers className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-300" />
                <span className="truncate font-mono text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                  {isAllCardsMode
                    ? `${t('all_cards')} (${savedCards.length})`
                    : cardInfo?.masked_key}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {!isAllCardsMode && (
                  <span className="font-mono text-xs font-semibold text-slate-500 dark:text-white/55">
                    ({savedCards.length})
                  </span>
                )}
                <ChevronDown className="h-4 w-4 text-slate-500 dark:text-white/60" />
              </span>
            </button>
          ) : (
            <div className="flex items-center justify-between gap-2 border-b border-slate-900/10 bg-slate-900/[0.03] px-3.5 py-2.5 sm:px-4 sm:py-3.5 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="flex min-w-0 items-center gap-1.5">
                <Badge
                  variant="default"
                  className="shrink-0 px-2 py-0.5 font-mono text-[11px]"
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
                className="!h-9 !px-3 text-xs"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t('change_card')}</span>
              </Button>
            </div>
          )}

          {/* Quota & primary actions (single Add Cards + Refresh) */}
          <div className="space-y-2.5 px-3.5 py-3 sm:space-y-4 sm:p-4">
            <div className="space-y-1.5 sm:space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 sm:text-xs dark:text-white/55">
                  {t('remaining_quota')}
                </span>
                {refreshing ? (
                  <Skeleton className="h-5 w-14 sm:h-6" />
                ) : (
                  <span className="font-mono text-base font-bold text-slate-900 sm:text-xl dark:text-white">
                    {displayRemainingText}{' '}
                    <span className="text-xs font-semibold text-slate-500 dark:text-white/55">
                      / {displayTotalText}
                    </span>
                  </span>
                )}
              </div>
              {refreshing ? (
                <Skeleton className="h-2 w-full rounded-full sm:h-2.5" />
              ) : (
                <div className="h-2 w-full overflow-hidden rounded-full border border-slate-900/10 bg-slate-900/[0.06] sm:h-2.5 dark:border-white/12 dark:bg-white/[0.06]">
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

            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              <Button
                type="button"
                variant="yellow"
                size="default"
                onClick={onOpenAddCards}
                className="w-full !px-3"
              >
                <Plus className="h-4 w-4" />
                <span>{t('add_cards_btn')}</span>
              </Button>
              <Button
                type="button"
                variant="neutral"
                size="default"
                disabled={refreshing}
                onClick={onRefreshQuota}
                className="w-full !px-3"
              >
                <RefreshCw
                  className={cn('h-4 w-4', refreshing && 'animate-spin')}
                />
                <span>{t('refresh')}</span>
              </Button>
            </div>
          </div>

          {/* Workspace navigation */}
          <div className="border-t border-slate-900/10 px-3 py-2.5 sm:p-3 dark:border-white/10">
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
                        <span className="rounded-full border border-slate-900/12 bg-slate-900/[0.06] px-2 py-0.5 font-mono text-[11px] leading-none text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-white/90">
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
