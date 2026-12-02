import { type QueueActivityData } from '@/lib/api';
import { useLanguage } from '@/contexts/LanguageContext';

interface QueueActivityHeatmapProps {
  data: QueueActivityData | null;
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

export function QueueActivityHeatmap({ data }: QueueActivityHeatmapProps) {
  const { t } = useLanguage();
  const total = data?.total ?? 0;
  const max = data?.max ?? 0;
  const cells = data?.cells ?? [];

  return (
    <section
      aria-labelledby="queueActivityTitle"
      className="rounded-[6px] border-2 border-black bg-background px-3.5 py-2.5"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 id="queueActivityTitle" className="text-xs font-bold">
            {t('queue_activity_title')}
          </h3>
          <span className="text-[11px] font-medium text-neutral-600">
            · 0–{max} {t('per_5_min')}
          </span>
        </div>
        <strong
          aria-live="polite"
          className="rounded-[4px] border border-black bg-white px-2 py-0.5 font-mono text-[11px] font-bold"
        >
          {total} {t('tasks_unit')}
        </strong>
      </div>

      <div
        role="img"
        aria-label={`${total} ${t('tasks_unit')}`}
        className="grid grid-cols-12 gap-1 sm:grid-cols-24"
      >
        {cells.map((cell) => {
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
