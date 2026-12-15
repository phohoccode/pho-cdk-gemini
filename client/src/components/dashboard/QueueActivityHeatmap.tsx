import * as React from 'react';
import { type CdkProvider, type QueueActivityData } from '@/lib/api';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme, type ThemeMode } from '@/contexts/ThemeContext';
import { Skeleton } from '@/components/ui/Skeleton';
import { Badge } from '@/components/ui/Badge';

interface QueueActivityHeatmapProps {
  data: QueueActivityData | null;
  loading?: boolean;
  provider?: CdkProvider;
}

function formatHm(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getCellColor(count: number, max: number, theme: ThemeMode): string {
  if (count <= 0 || max <= 0) {
    return theme === 'dark'
      ? 'rgba(255, 255, 255, 0.04)'
      : 'rgba(15, 23, 42, 0.05)';
  }
  const ratio = count / max;
  if (theme === 'dark') {
    if (ratio <= 0.33) return 'rgba(56, 189, 248, 0.28)';
    if (ratio <= 0.66) return 'rgba(56, 189, 248, 0.6)';
    return 'rgba(52, 211, 153, 0.78)';
  }
  if (ratio <= 0.33) return 'rgba(14, 165, 233, 0.26)';
  if (ratio <= 0.66) return 'rgba(14, 165, 233, 0.62)';
  return 'rgba(16, 185, 129, 0.78)';
}

export const QueueActivityHeatmap = React.memo(function QueueActivityHeatmap({
  data,
  loading = false,
  provider,
}: QueueActivityHeatmapProps) {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const isG3m = provider === 'g3m' || data?.provider === 'g3m';

  if (isG3m) {
    const queued = data?.queue?.queued ?? 0;
    const subscribing = data?.queue?.subscribing ?? 0;
    const updatedAt = data?.queue?.updated_at
      ? formatHm(data.queue.updated_at * 1000)
      : '';

    return (
      <section
        aria-labelledby="queueActivityTitle"
        aria-busy={loading}
        className="border-b border-slate-900/10 bg-slate-900/[0.02] px-4 py-3 sm:px-5 dark:border-white/10 dark:bg-white/[0.02]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              id="queueActivityTitle"
              className="text-xs font-bold text-slate-800 dark:text-white/85"
            >
              {t('g3m_queue_title')}
            </h3>
            {updatedAt && !loading && (
              <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-white/50">
                · {t('g3m_queue_updated')} {updatedAt}
              </span>
            )}
          </div>
          {loading ? (
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral" className="font-mono text-[11px]">
                {t('g3m_queue_waiting')}: {queued}
              </Badge>
              <Badge variant="cyan" className="font-mono text-[11px]">
                {t('g3m_queue_subscribing')}: {subscribing}
              </Badge>
            </div>
          )}
        </div>
      </section>
    );
  }

  const total = data?.total ?? 0;
  const max = data?.max ?? 0;
  const cells = data?.cells ?? [];

  return (
    <section
      aria-labelledby="queueActivityTitle"
      aria-busy={loading}
      className="border-b border-slate-900/10 bg-slate-900/[0.02] px-4 py-3 sm:px-5 dark:border-white/10 dark:bg-white/[0.02]"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3
            id="queueActivityTitle"
            className="text-xs font-bold text-slate-800 dark:text-white/85"
          >
            {t('queue_activity_title')}
          </h3>
          {loading ? (
            <Skeleton className="h-3.5 w-24" />
          ) : (
            <span className="text-[11px] font-medium text-slate-500 dark:text-white/50">
              · 0–{max} {t('per_5_min')}
            </span>
          )}
        </div>
        {loading ? (
          <Skeleton className="h-5 w-16 rounded-full" />
        ) : (
          <strong
            aria-live="polite"
            className="rounded-full border border-slate-900/12 bg-white/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-800 dark:border-white/15 dark:bg-white/[0.07] dark:text-white/90"
          >
            {total} {t('tasks_unit')}
          </strong>
        )}
      </div>

      <div
        role="img"
        aria-label={`${total} ${t('tasks_unit')}`}
        className="grid grid-cols-12 gap-1 sm:grid-cols-24"
      >
        {loading
          ? Array.from({ length: 24 }).map((_, idx) => (
              <Skeleton key={idx} className="h-3.5 rounded-[4px]" />
            ))
          : cells.map((cell) => {
              const range = `${formatHm(cell.start_ms)} - ${formatHm(cell.end_ms)}`;
              const label = `${range}: ${cell.count} ${t('tasks_unit')}`;
              return (
                <span
                  key={cell.start_ms}
                  title={label}
                  aria-label={label}
                  style={{
                    backgroundColor: getCellColor(cell.count, max, theme),
                  }}
                  className="h-3.5 rounded-[4px] border border-slate-900/10 transition-colors dark:border-white/12"
                />
              );
            })}
      </div>
    </section>
  );
});
