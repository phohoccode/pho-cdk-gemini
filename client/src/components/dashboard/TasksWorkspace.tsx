import { Search, Download, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { GlassFieldInput } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { QueueActivityHeatmap } from '@/components/dashboard/QueueActivityHeatmap';
import { TaskRowCard } from '@/components/dashboard/TaskRowCard';
import { useLanguage } from '@/contexts/LanguageContext';
import type {
  CdkProvider,
  QueueActivityData,
  TaskItem,
  TaskStatusFilter,
} from '@/lib/api';
import { getTaskUniqueKey } from '@/lib/taskUtils';
import { cn } from '@/lib/utils';

interface TasksWorkspaceProps {
  provider: CdkProvider;
  isAllCardsMode?: boolean;
  tasks: TaskItem[];
  totalTaskCount: number;
  isDashboardLoading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter?: TaskStatusFilter;
  onStatusFilterChange?: (filter: TaskStatusFilter) => void;
  statusCounts?: {
    all: number;
    active: number;
    success: number;
    failed: number;
  };
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  queueActivity: QueueActivityData | null;
  expandedTaskIds: Record<string, boolean>;
  onToggleExpand: (taskKey: string) => void;
  onSelectSourceCard?: (cardKey: string) => void;
  onExportAll: () => void;
  onCopyLink: (url: string) => void;
  onRequestCancel: (task: TaskItem) => void;
}

export function TasksWorkspace({
  provider,
  isAllCardsMode = false,
  tasks,
  totalTaskCount,
  isDashboardLoading,
  searchQuery,
  onSearchChange,
  statusFilter = 'all',
  onStatusFilterChange,
  statusCounts,
  page,
  totalPages,
  onPageChange,
  queueActivity,
  expandedTaskIds,
  onToggleExpand,
  onSelectSourceCard,
  onExportAll,
  onCopyLink,
  onRequestCancel,
}: TasksWorkspaceProps) {
  const { t } = useLanguage();

  const filterOptions: Array<{
    value: TaskStatusFilter;
    label: string;
    count: number;
    activeClass: string;
  }> = [
    {
      value: 'all',
      label: t('filter_all'),
      count: statusCounts?.all ?? totalTaskCount,
      activeClass:
        'border-slate-900/20 bg-slate-900/10 text-slate-950 dark:border-white/25 dark:bg-white/15 dark:text-white',
    },
    {
      value: 'active',
      label: t('filter_active'),
      count: statusCounts?.active ?? 0,
      activeClass:
        'border-sky-500/35 bg-sky-500/15 text-sky-900 dark:border-sky-400/35 dark:bg-sky-400/18 dark:text-sky-100',
    },
    {
      value: 'success',
      label: t('filter_success'),
      count: statusCounts?.success ?? 0,
      activeClass:
        'border-emerald-500/35 bg-emerald-500/15 text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-400/18 dark:text-emerald-100',
    },
    {
      value: 'failed',
      label: t('filter_failed'),
      count: statusCounts?.failed ?? 0,
      activeClass:
        'border-rose-500/35 bg-rose-500/15 text-rose-900 dark:border-rose-400/35 dark:bg-rose-400/18 dark:text-rose-100',
    },
  ];

  return (
    <Card>
      <div className="flex flex-col overflow-hidden rounded-[inherit]">
        <CardHeader className="flex flex-col gap-3 border-b border-slate-900/10 bg-slate-900/[0.02] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex items-center gap-2.5">
            <CardTitle className="text-lg sm:text-xl">{t('my_tasks')}</CardTitle>
            {isDashboardLoading ? (
              <Skeleton className="h-6 w-9 rounded-full" />
            ) : (
              <Badge variant="neutral" className="font-mono">
                {totalTaskCount}
              </Badge>
            )}
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <div className="min-w-0 flex-1 sm:w-56 sm:flex-none">
              <GlassFieldInput
                size="sm"
                start={<Search className="h-3.5 w-3.5" />}
                value={searchQuery}
                onValueChange={onSearchChange}
                placeholder={t('search_account')}
                className="!w-full sm:!w-56"
                inputClassName="text-xs"
              />
            </div>
            <Button
              type="button"
              variant="yellow"
              size="sm"
              onClick={onExportAll}
              className="!h-9 shrink-0 px-3.5"
            >
              <Download className="h-4 w-4" />
              <span>{t('export_all')}</span>
            </Button>
          </div>
        </CardHeader>

        {isAllCardsMode && onStatusFilterChange ? (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-900/10 bg-slate-900/[0.015] px-4 py-2.5 sm:px-5 dark:border-white/10 dark:bg-white/[0.02]">
            {filterOptions.map((opt) => {
              const active = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onStatusFilterChange(opt.value)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-colors',
                    active
                      ? opt.activeClass
                      : 'border-slate-900/10 bg-transparent text-slate-600 hover:bg-slate-900/[0.05] hover:text-slate-900 dark:border-white/10 dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white'
                  )}
                >
                  <span>{opt.label}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <QueueActivityHeatmap
            data={queueActivity}
            loading={isDashboardLoading}
            provider={provider}
          />
        )}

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
                    <Skeleton className="h-7 w-7 rounded-full" />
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
                      <Skeleton className="h-5 w-14 rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : tasks.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-slate-900/[0.015] px-6 py-14 text-center dark:bg-white/[0.015]">
              <CheckCircle2 className="mb-3 h-10 w-10 text-sky-600/75 dark:text-sky-300/75" />
              <p className="text-base font-bold text-slate-900 dark:text-white">
                {isAllCardsMode && (statusFilter !== 'all' || searchQuery.trim())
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
              className="mt-auto flex items-center justify-between border-t border-slate-900/10 bg-slate-900/[0.02] px-4 py-3 sm:px-5 dark:border-white/10 dark:bg-white/[0.02]"
            >
              <Button
                type="button"
                variant="neutral"
                size="sm"
                disabled={page <= 1}
                onClick={() => onPageChange(Math.max(1, page - 1))}
              >
                {t('task_prev')}
              </Button>
              <span
                className="font-mono text-xs font-bold text-slate-700 dark:text-white/80"
                aria-live="polite"
              >
                {t('page_of', { page, total: totalPages })}
              </span>
              <Button
                type="button"
                variant="neutral"
                size="sm"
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
