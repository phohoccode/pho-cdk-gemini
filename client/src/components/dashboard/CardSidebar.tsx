import { Plus, RefreshCw, LayoutList, PlusSquare, LogOut, SlidersHorizontal, ListChecks } from 'lucide-react';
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

export function CardSidebar({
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
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b-2 border-black bg-nb-yellow px-3.5 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5">
            <Badge
              variant="neutral"
              className="shrink-0 px-1.5 py-0 font-mono text-[10px]"
            >
              {isG3m ? 'G3M' : 'P3M'}
            </Badge>
            <span className="truncate font-mono text-xs font-bold sm:text-sm">
              {cardInfo.masked_key}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenChangeCard}
            className="inline-flex shrink-0 items-center gap-1 rounded-[4px] border-2 border-black bg-white px-2 py-0.5 text-[11px] font-bold shadow-[2px_2px_0px_0px_#000] transition-all hover:bg-neutral-100 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer"
          >
            <LogOut className="h-3 w-3" />
            <span>{t('change_card')}</span>
          </button>
        </div>

        <div className="space-y-3 p-3.5 sm:space-y-3.5 sm:p-4">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs font-bold uppercase text-neutral-600">
                {t('remaining_quota')}
              </span>
              {refreshing ? (
                <Skeleton className="h-6 w-14" />
              ) : (
                <span className="font-mono text-lg font-bold sm:text-xl">
                  {cardInfo.remaining_quota}{' '}
                  <span className="text-xs font-bold text-neutral-600">
                    / {cardInfo.total_quota}
                  </span>
                </span>
              )}
            </div>
            {refreshing ? (
              <Skeleton className="h-2.5 w-full" />
            ) : (
              <div className="h-2.5 w-full overflow-hidden rounded-[4px] border-2 border-black bg-background">
                <div
                  className={cn(
                    'h-full transition-all',
                    quotaPct > 0 ? 'bg-nb-lime' : 'bg-nb-red'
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

        <div className="grid grid-cols-2 divide-x-2 divide-black border-t-2 border-black lg:grid-cols-1 lg:divide-x-0 lg:divide-y-2">
          {[
            {
              id: 'tasks' as WorkspaceTab,
              label: t('nav_tasks'),
              icon: LayoutList,
              badge: totalTaskCount,
              activeBg: 'bg-nb-yellow',
            },
            {
              id: 'create' as WorkspaceTab,
              label: t('nav_create'),
              icon: PlusSquare,
              activeBg: 'bg-nb-yellow',
            },
          ].map(({ id, label, icon: Icon, badge, activeBg }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className={cn(
                  'flex w-full items-center justify-between gap-1.5 px-3 py-2.5 text-left text-xs font-bold transition-colors cursor-pointer sm:px-4 sm:py-3 sm:text-sm focus-visible:outline-none',
                  isActive ? activeBg : 'bg-white hover:bg-neutral-100'
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                {badge !== undefined &&
                  (isDashboardLoading ? (
                    <Skeleton className="h-4 w-7 shrink-0" />
                  ) : (
                    <Badge
                      variant="neutral"
                      className="shrink-0 px-1.5 py-0 font-mono text-[10px] sm:px-2 sm:text-[11px]"
                    >
                      {badge}
                    </Badge>
                  ))}
              </button>
            );
          })}
        </div>
      </Card>
    </aside>
  );
}
