import { type CdkProvider, type QueueActivityData } from '@/lib/api';
import { useLanguage } from '@/contexts/LanguageContext';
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

function getCellColor(count: number, max: number): string {
  if (count <= 0 || max <= 0) return '#ffffff';
  const ratio = count / max;
  if (ratio <= 0.25) return '#fff3b0';
  if (ratio <= 0.5) return '#ffe156';
  if (ratio <= 0.75) return '#ff8a5b';
  return '#7bf1a8';
}

export function QueueActivityHeatmap({
  data,
  loading = false,
  provider,
}: QueueActivityHeatmapProps) {
  const { t } = useLanguage();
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
        className="border-b-2 border-black bg-background px-3.5 py-3 sm:px-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id="queueActivityTitle" className="text-xs font-bold">
              {t('g3m_queue_title')}
            </h3>
            {updatedAt && !loading && (
              <span className="font-mono text-[11px] font-medium text-neutral-600">
                · {t('g3m_queue_updated')} {updatedAt}
              </span>
            )}
          </div>
          {loading ? (
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-5 w-20" />
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="yellow" className="font-mono text-[11px]">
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
      className="border-b-2 border-black bg-background px-3.5 py-3 sm:px-5"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 id="queueActivityTitle" className="text-xs font-bold">
            {t('queue_activity_title')}
          </h3>
          {loading ? (
            <Skeleton className="h-3.5 w-24" />
          ) : (
            <span className="text-[11px] font-medium text-neutral-600">
              · 0–{max} {t('per_5_min')}
            </span>
          )}
        </div>
        {loading ? (
          <Skeleton className="h-5 w-16" />
        ) : (
          <strong
            aria-live="polite"
            className="rounded-[4px] border border-black bg-white px-2 py-0.5 font-mono text-[11px] font-bold"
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
              <Skeleton key={idx} className="h-3.5 rounded-[2px]" />
            ))
          : cells.map((cell) => {
              const range = `${formatHm(cell.start_ms)} - ${formatHm(cell.end_ms)}`;
              const label = `${range}: ${cell.count} ${t('tasks_unit')}`;
              return (
                <span
                  key={cell.start_ms}
                  title={label}
                  aria-label={label}
                  style={{ backgroundColor: getCellColor(cell.count, max) }}
                  className="h-3.5 rounded-[2px] border border-black"
                />
              );
            })}
      </div>
    </section>
  );
}
