import { Search, CheckCircle2 } from 'lucide-react';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { GlassFieldInput } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { TaskRowCard } from '@/components/dashboard/TaskRowCard';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TaskItem, TaskStatusFilter } from '@/lib/api';
import { getTaskUniqueKey } from '@/lib/taskUtils';

interface TasksWorkspaceProps {
  isAllCardsMode?: boolean;
  tasks: TaskItem[];
  totalTaskCount: number;
  isDashboardLoading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: TaskStatusFilter;
  onStatusFilterChange: (filter: TaskStatusFilter) => void;
  statusCounts: {
    all: number;
    active: number;
    success: number;
    failed: number;
  };
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  expandedTaskIds: Record<string, boolean>;
  onToggleExpand: (taskKey: string) => void;
  onSelectSourceCard?: (cardKey: string) => void;
  onCopyLink: (url: string) => void;
  onRequestCancel: (task: TaskItem) => void;
}

export function TasksWorkspace({
  isAllCardsMode = false,
  tasks,
  totalTaskCount,
  isDashboardLoading,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  statusCounts,
  page,
  totalPages,
  onPageChange,
  expandedTaskIds,
  onToggleExpand,
  onSelectSourceCard,
  onCopyLink,
  onRequestCancel,
}: TasksWorkspaceProps) {
  const { t } = useLanguage();

  const filterHighlightClass =
    statusFilter === 'active'
      ? 'bg-sky-500/18 border border-sky-500/30 shadow-sm dark:bg-sky-500/30 dark:border-sky-300/35 dark:shadow-none'
      : statusFilter === 'success'
      ? 'bg-emerald-500/18 border border-emerald-500/30 shadow-sm dark:bg-emerald-500/30 dark:border-emerald-300/35 dark:shadow-none'
      : statusFilter === 'failed'
      ? 'bg-rose-500/18 border border-rose-500/30 shadow-sm dark:bg-rose-500/30 dark:border-rose-300/35 dark:shadow-none'
      : 'bg-white shadow-sm border border-slate-900/8 dark:bg-sky-500/30 dark:border-sky-300/30 dark:shadow-none';

  const filterOptions: Array<{
    value: TaskStatusFilter;
    label: string;
    shortLabel: string;
    count: number;
  }> = [
    {
      value: 'all',
      label: t('filter_all'),
      shortLabel: t('filter_all_short'),
      count: statusCounts.all,
    },
    {
      value: 'active',
      label: t('filter_active'),
      shortLabel: t('filter_active_short'),
      count: statusCounts.active,
    },
    {
      value: 'success',
      label: t('filter_success'),
      shortLabel: t('filter_success_short'),
      count: statusCounts.success,
    },
    {
      value: 'failed',
      label: t('filter_failed'),
      shortLabel: t('filter_failed_short'),
      count: statusCounts.failed,
    },
  ];

  return (
    <Card>
      <div className="flex flex-col overflow-hidden rounded-[inherit]">
        <CardHeader className="flex flex-col gap-2.5 border-b border-slate-900/10 bg-slate-900/[0.02] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex items-center gap-2.5">
            <CardTitle className="text-base sm:text-xl">{t('my_tasks')}</CardTitle>
            {isDashboardLoading ? (
              <Skeleton className="h-6 w-9 rounded-full" />
            ) : (
              <Badge variant="neutral" className="font-mono text-xs">
                {totalTaskCount}
              </Badge>
            )}
          </div>
          <div className="w-full sm:w-64">
            <GlassFieldInput
              size="md"
              start={<Search className="h-4 w-4" />}
              value={searchQuery}
              onValueChange={onSearchChange}
              placeholder={t('search_account')}
              className="!w-full sm:!w-64"
              inputClassName="text-sm"
            />
          </div>
        </CardHeader>

        {/* Unified Liquid Glass Tabs status filter bar — fits 100% width on mobile without scroll */}
        <div className="border-b border-slate-900/10 bg-slate-900/[0.015] px-3 py-2.5 sm:px-5 sm:py-3 dark:border-white/10 dark:bg-white/[0.02]">
          <GlassTabs<TaskStatusFilter>
            aria-label={t('my_tasks')}
            size="lg"
            value={statusFilter}
            onValueChange={onStatusFilterChange}
            highlightClassName={filterHighlightClass}
            className="w-full *:flex-1 border border-slate-900/10 !bg-slate-900/[0.04] [&_[role=radio]]:!px-1.5 [&_[role=radio]]:!text-xs sm:w-auto sm:*:flex-none sm:[&_[role=radio]]:!px-4 sm:[&_[role=radio]]:!text-sm dark:border-white/10 dark:!bg-white/[0.04]"
            options={filterOptions.map((opt) => ({
              value: opt.value,
              'aria-label': `${opt.label} (${opt.count})`,
              label: (
                <span className="inline-flex items-center gap-1 sm:gap-1.5">
                  <span className="sm:hidden">{opt.shortLabel}</span>
                  <span className="hidden sm:inline">{opt.label}</span>
                  <span className="font-mono text-[11px] font-bold opacity-75 sm:rounded-full sm:border sm:border-slate-900/12 sm:bg-slate-900/[0.06] sm:px-1.5 sm:py-0.5 sm:leading-none sm:opacity-100 dark:sm:border-white/15 dark:sm:bg-white/10">
                    {opt.count}
                  </span>
                </span>
              ),
            }))}
          />
        </div>

        <div className="flex flex-1 flex-col">
          {isDashboardLoading ? (
            <div
              className="divide-y divide-slate-900/10 dark:divide-white/10"
              aria-busy="true"
              aria-label={t('loading_tasks_aria')}
            >
              {Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="p-4 sm:px-5 sm:py-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-44 sm:w-56" />
                      <Skeleton className="h-5 w-20 rounded-full" />
                    </div>
                    <Skeleton className="h-9 w-24 rounded-full" />
                  </div>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                    <div className="flex w-full items-center gap-1 sm:flex-1">
                      {Array.from({ length: 11 }).map((__, segIdx) => (
                        <Skeleton
                          key={segIdx}
                          className="h-2 flex-1 rounded-full"
                        />
                      ))}
                    </div>
                    <div className="flex items-center justify-between gap-2 sm:justify-end">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-6 w-16 rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : tasks.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-slate-900/[0.015] px-6 py-14 text-center dark:bg-white/[0.015]">
              <CheckCircle2 className="mb-3 h-10 w-10 text-sky-600/75 dark:text-sky-300/75" />
              <p className="text-base font-bold text-slate-900 dark:text-white">
                {statusFilter !== 'all' || searchQuery.trim()
                  ? t('no_filtered_tasks')
                  : t('no_tasks')}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-white/55">
                {t('no_tasks_desc')}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-900/10 dark:divide-white/10">
              {tasks.map((task) => {
                const taskKey = getTaskUniqueKey(task);
                return (
                  <TaskRowCard
                    key={taskKey}
                    task={task}
                    isExpanded={Boolean(expandedTaskIds[taskKey])}
                    showCardBadge={isAllCardsMode}
                    onSelectSourceCard={onSelectSourceCard}
                    onToggleExpand={onToggleExpand}
                    onCopyLink={onCopyLink}
                    onRequestCancel={onRequestCancel}
                  />
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <nav
              aria-label={t('pagination_aria')}
              className="mt-auto flex items-center justify-between border-t border-slate-900/10 bg-slate-900/[0.02] px-4 py-3.5 sm:px-5 dark:border-white/10 dark:bg-white/[0.02]"
            >
              <Button
                type="button"
                variant="neutral"
                size="default"
                disabled={page <= 1}
                onClick={() => onPageChange(Math.max(1, page - 1))}
              >
                {t('task_prev')}
              </Button>
              <span
                className="font-mono text-xs font-bold text-slate-700 sm:text-sm dark:text-white/80"
                aria-live="polite"
              >
                {t('page_of', { page, total: totalPages })}
              </span>
              <Button
                type="button"
                variant="neutral"
                size="default"
                disabled={page >= totalPages}
                onClick={() => onPageChange(Math.min(totalPages, page + 1))}
              >
                {t('task_next')}
              </Button>
            </nav>
          )}
        </div>
      </div>
    </Card>
  );
}
