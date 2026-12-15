import * as React from 'react';
import {
  Plus,
  RefreshCw,
  LayoutList,
  PlusSquare,
  LogOut,
  SlidersHorizontal,
  ListChecks,
} from 'lucide-react';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { useLanguage } from '@/contexts/LanguageContext';
import type { CardInfo, WorkspaceTab } from '@/lib/api';
import { cn } from '@/lib/utils';

interface CardSidebarProps {
  cardInfo: CardInfo;
  isG3m: boolean;
  refreshing: boolean;
  isDashboardLoading: boolean;
  totalTaskCount: number;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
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
  cardInfo,
  isG3m,
  refreshing,
  isDashboardLoading,
  totalTaskCount,
  activeTab,
  onSelectTab,
  onOpenChangeCard,
  onOpenRecharge,
  onOpenBatchCheck,
  onRefreshQuota,
}: CardSidebarProps) {
  const { t } = useLanguage();
  const isDesktop = useIsDesktop();

  const quotaPct =
    cardInfo.total_quota_units > 0
      ? Math.min(
          100,
          Math.round(
            (cardInfo.remaining_quota_units / cardInfo.total_quota_units) * 100
          )
        )
      : 0;

  return (
    <aside className="lg:sticky lg:top-20 lg:col-span-3">
      <Card>
        <div className="overflow-hidden rounded-[inherit]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-900/10 bg-slate-900/[0.03] px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
            <div className="flex min-w-0 items-center gap-1.5">
              <Badge
                variant="default"
                className="shrink-0 px-2 py-0.5 font-mono text-[10px]"
              >
                {isG3m ? 'G3M' : 'P3M'}
              </Badge>
              <span className="truncate font-mono text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                {cardInfo.masked_key}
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
          </div>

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
                    {cardInfo.remaining_quota}{' '}
                    <span className="text-xs font-semibold text-slate-500 dark:text-white/55">
                      / {cardInfo.total_quota}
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
            {isG3m && onOpenBatchCheck && (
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
