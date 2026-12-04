import { Search, Download, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/Skeleton';
import { QueueActivityHeatmap } from '@/components/dashboard/QueueActivityHeatmap';
import { TaskRowCard } from '@/components/dashboard/TaskRowCard';
import { useLanguage } from '@/contexts/LanguageContext';
import type { CdkProvider, QueueActivityData, TaskItem } from '@/lib/api';

interface TasksWorkspaceProps {
  provider: CdkProvider;
  isG3m: boolean;
  tasks: TaskItem[];
  totalTaskCount: number;
  isDashboardLoading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  queueActivity: QueueActivityData | null;
  expandedTaskIds: Record<string, boolean>;
  onToggleExpand: (taskId: string) => void;
  onExportAll: () => void;
  onCopyLink: (url: string) => void;
  onRequestCancel: (task: TaskItem) => void;
}

export function TasksWorkspace({
  provider,
  isG3m,
  tasks,
  totalTaskCount,
  isDashboardLoading,
  searchQuery,
  onSearchChange,
  page,
  totalPages,
  onPageChange,
  queueActivity,
  expandedTaskIds,
  onToggleExpand,
  onExportAll,
  onCopyLink,
  onRequestCancel,
}: TasksWorkspaceProps) {
  const { t } = useLanguage();

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader className="flex flex-col gap-3 border-b-2 border-black bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-center gap-2.5">
          <CardTitle className="text-lg sm:text-xl">{t('my_tasks')}</CardTitle>
          {isDashboardLoading ? (
            <Skeleton className="h-6 w-9" />
          ) : (
            <Badge variant="neutral" className="font-mono">
              {totalTaskCount}
            </Badge>
          )}
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-600" />
            <Input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('search_account')}
              className="h-9 pl-8 text-xs"
            />
          </div>
          <Button
            type="button"
            variant="yellow"
            size="sm"
            onClick={onExportAll}
            className="h-9 shrink-0 px-3"
          >
            <Download className="h-4 w-4" />
            <span>{t('export_all')}</span>
          </Button>
        </div>
      </CardHeader>

      <QueueActivityHeatmap
        data={queueActivity}
        loading={isDashboardLoading}
        provider={provider}
      />

      <div className="flex flex-1 flex-col">
        {isDashboardLoading ? (
          <div
            className="divide-y-2 divide-black"
            aria-busy="true"
            aria-label={t('loading_tasks_aria')}
          >
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="p-3.5 sm:px-5 sm:py-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-4 w-44 sm:w-56" />
                    <Skeleton className="h-5 w-20" />
                  </div>
                  <Skeleton className="h-7 w-7" />
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                  <div className="flex w-full items-center gap-1 sm:flex-1">
                    {Array.from({ length: 11 }).map((__, segIdx) => (
                      <Skeleton
                        key={segIdx}
                        className="h-2.5 flex-1 rounded-[2px]"
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-5 w-14" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : tasks.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center bg-background/60 px-6 py-14 text-center">
            <CheckCircle2 className="mb-3 h-10 w-10 text-neutral-700" />
            <p className="text-base font-bold">{t('no_tasks')}</p>
            <p className="mt-1 text-xs font-medium text-neutral-600">
              {t('no_tasks_desc')}
            </p>
          </div>
        ) : (
          <div className="divide-y-2 divide-black">
            {tasks.map((task) => (
              <TaskRowCard
                key={task.task_id}
                task={task}
                isG3m={isG3m}
                isExpanded={Boolean(expandedTaskIds[task.task_id])}
                onToggleExpand={() => onToggleExpand(task.task_id)}
                onCopyLink={onCopyLink}
                onRequestCancel={onRequestCancel}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <nav
            aria-label={t('pagination_aria')}
            className="mt-auto flex items-center justify-between border-t-2 border-black px-3.5 py-3 sm:px-5"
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
            <span className="font-mono text-xs font-bold" aria-live="polite">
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
    </Card>
  );
}
