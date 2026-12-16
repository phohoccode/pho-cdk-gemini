import * as React from 'react';
import {
  Copy,
  XCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TaskItem } from '@/lib/api';
import {
  localizeErrorCode,
  localizePlanName,
  localizeStatusText,
  localizeStepLabel,
  localizeUpstreamMessage,
} from '@/lib/localize';
import {
  formatQuotaFromUnits,
  formatTaskTime,
  getStatusBadgeVariant,
  getTaskUniqueKey,
  isFailureStatus,
  isTerminalStatus,
  summarizeTimeline,
} from '@/lib/taskUtils';
import { cn } from '@/lib/utils';

interface TaskRowCardProps {
  task: TaskItem;
  isExpanded: boolean;
  showCardBadge?: boolean;
  onSelectSourceCard?: (cardKey: string) => void;
  onToggleExpand: (taskKey: string) => void;
  onCopyLink: (url: string) => void;
  onRequestCancel: (task: TaskItem) => void;
}

export const TaskRowCard = React.memo(function TaskRowCard({
  task,
  isExpanded,
  showCardBadge = false,
  onSelectSourceCard,
  onToggleExpand,
  onCopyLink,
  onRequestCancel,
}: TaskRowCardProps) {
  const { lang, t } = useLanguage();
  const taskKey = getTaskUniqueKey(task);

  const displayEmail = task.email || task.account || task.task_id;
  const steps = Array.isArray(task.progress_steps) ? task.progress_steps : [];
  const timelineSummary = summarizeTimeline(steps, lang);
  const statusLabel = localizeStatusText(task, lang);
  const rawDetail =
    task.error_message ||
    task.message ||
    (steps.length === 0 ? task.progress_message : '');
  const detailMessage = task.error_code
    ? localizeErrorCode(task.error_code, rawDetail, lang)
    : localizeUpstreamMessage(rawDetail, lang);
  const isFailure =
    Boolean(task.error_message || task.error_code) ||
    isFailureStatus(task.status);
  const isRedundantDetail =
    !isFailure &&
    detailMessage.trim().toLowerCase() === statusLabel.trim().toLowerCase();
  const shouldShowDetail = Boolean(
    detailMessage &&
      !isRedundantDetail &&
      (isFailure ||
        task.status === 'cancelled' ||
        steps.length === 0 ||
        (rawDetail !== 'Hoàn tất' && rawDetail !== task.progress_message))
  );
  const timeText = formatTaskTime(task.updated_at || task.created_at);

  const metaParts: string[] = [];
  if (task.service_type) {
    metaParts.push(
      task.service_type === 'link_only' ? t('link_only') : t('full_sub')
    );
  }
  if (task.plan_name) {
    metaParts.push(localizePlanName(task.plan_name, lang));
  }
  if (timeText) {
    metaParts.push(timeText);
  }
  if (
    !isTerminalStatus(task.status) &&
    task.eta_min_minutes != null &&
    task.eta_max_minutes != null
  ) {
    metaParts.push(
      t('eta_range', {
        min: task.eta_min_minutes,
        max: task.eta_max_minutes,
      })
    );
  }
  if (typeof task.charged_units === 'number' && task.charged_units > 0) {
    metaParts.push(
      t('task_charged', { quota: formatQuotaFromUnits(task.charged_units) })
    );
  }
  if (typeof task.refunded_units === 'number' && task.refunded_units > 0) {
    metaParts.push(
      t('task_refunded', { quota: formatQuotaFromUnits(task.refunded_units) })
    );
  }

  return (
    <div className="cv-auto p-4 transition-colors hover:bg-slate-900/[0.025] sm:px-5 sm:py-4 dark:hover:bg-white/[0.025]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <strong className="min-w-0 max-w-full truncate font-mono text-xs text-slate-900 sm:text-sm dark:text-white">
              {displayEmail}
            </strong>
            <Badge
              variant={getStatusBadgeVariant(task.status)}
              className="shrink-0 text-[11px]"
            >
              {localizeStatusText(task, lang)}
              {task.queue_position != null &&
                task.queue_position > 0 &&
                !isTerminalStatus(task.status) &&
                ` #${task.queue_position}${
                  task.queue_total != null && task.queue_total > 0
                    ? `/${task.queue_total}`
                    : ''
                }`}
            </Badge>
            {showCardBadge && task.source_masked_key && (
              <button
                type="button"
                onClick={() => {
                  if (task.source_card_key && onSelectSourceCard) {
                    onSelectSourceCard(task.source_card_key);
                  }
                }}
                className={cn(
                  'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[11px] font-bold transition-colors',
                  task.source_provider === 'g3m'
                    ? 'border-sky-500/25 bg-sky-500/10 text-sky-800 hover:bg-sky-500/20 dark:border-sky-400/25 dark:bg-sky-400/12 dark:text-sky-200 dark:hover:bg-sky-400/22'
                    : 'border-amber-500/25 bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 dark:border-amber-400/25 dark:bg-amber-400/12 dark:text-amber-200 dark:hover:bg-amber-400/22'
                )}
              >
                <span>{task.source_provider === 'g3m' ? 'G3M' : 'P3M'}</span>
                <span className="opacity-50">·</span>
                <span>{task.source_masked_key}</span>
              </button>
            )}
          </div>
          {metaParts.length > 0 && (
            <p className="font-mono text-[11px] font-medium text-slate-500 dark:text-white/55">
              {metaParts.join(' · ')}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {task.result_link && (
            <Button
              type="button"
              variant="lime"
              size="sm"
              pull={false}
              onClick={() => onCopyLink(task.result_link!)}
            >
              <Copy className="h-4 w-4" />
              <span className="hidden sm:inline">{t('copy_link')}</span>
            </Button>
          )}
          {(task.status === 'queued' || task.status === 'pending') && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              pull={false}
              aria-label={t('cancel_task_aria')}
              onClick={() => onRequestCancel(task)}
            >
              <XCircle className="h-4 w-4" />
              <span className="hidden sm:inline">{t('cancel_queued')}</span>
            </Button>
          )}
        </div>
      </div>

      {shouldShowDetail && (
        <div
          className={cn(
            'mt-2.5 flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed',
            isFailure
              ? 'border-rose-500/30 bg-rose-500/10 font-semibold text-rose-900 dark:border-rose-400/30 dark:bg-rose-500/12 dark:text-rose-100'
              : 'border-slate-900/10 bg-slate-900/[0.03] font-medium text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/80'
          )}
        >
          {isFailure ? (
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-300" />
          )}
          <span>{detailMessage}</span>
        </div>
      )}

      {steps.length > 0 && (
        <div className="mt-3 space-y-2.5">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <div
              className="flex w-full items-center gap-1 sm:flex-1"
              role="progressbar"
              aria-label={timelineSummary}
            >
              {steps.map((step, idx) => (
                <span
                  key={step.key || `${task.task_id}-${idx}`}
                  title={`${idx + 1}. ${localizeStepLabel(step, lang)}`}
                  className={cn(
                    'h-2 flex-1 rounded-full border border-slate-900/10 transition-colors dark:border-white/10',
                    step.state === 'done' &&
                      'bg-emerald-500/85 dark:bg-emerald-400/85',
                    step.state === 'active' &&
                      'bg-sky-500 animate-pulse dark:bg-sky-400',
                    (step.state === 'failed' || step.state === 'cancelled') &&
                      'bg-rose-500/85 dark:bg-rose-400/85',
                    step.state === 'pending' &&
                      'bg-slate-900/[0.08] dark:bg-white/[0.07]'
                  )}
                />
              ))}
            </div>

            <div className="flex w-full items-center justify-between gap-2 text-xs font-semibold text-slate-600 sm:w-auto sm:justify-end dark:text-white/75">
              <span className="truncate font-mono text-[11px]">
                {timelineSummary}
              </span>
              <button
                type="button"
                onClick={() => onToggleExpand(taskKey)}
                className="inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-slate-900/12 bg-slate-900/[0.05] px-3 py-1 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-900/[0.1] dark:border-white/15 dark:bg-white/[0.07] dark:text-white/85 dark:hover:bg-white/[0.14]"
              >
                <span>{lang === 'vi' ? 'Chi tiết' : 'Steps'}</span>
                {isExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {isExpanded && (
            <div
              className={cn(
                'grid grid-cols-2 gap-1.5 border-t border-slate-900/10 pt-2.5 sm:grid-cols-3 dark:border-white/10',
                steps.length <= 3 ? 'md:grid-cols-3' : 'md:grid-cols-4'
              )}
            >
              {steps.map((step, idx) => (
                <div
                  key={step.key || `${task.task_id}-exp-${idx}`}
                  className={cn(
                    'flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold',
                    step.state === 'done' &&
                      'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/12 dark:text-emerald-200',
                    step.state === 'active' &&
                      'border-sky-500/35 bg-sky-500/12 text-sky-800 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200',
                    (step.state === 'failed' || step.state === 'cancelled') &&
                      'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-200',
                    step.state === 'pending' &&
                      'border-slate-900/10 bg-slate-900/[0.03] text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/55'
                  )}
                >
                  <span className="font-mono text-[10px] opacity-75">
                    {idx + 1}.
                  </span>
                  <span className="truncate">
                    {localizeStepLabel(step, lang)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {task.result_link && (
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs dark:border-emerald-400/25">
          <a
            href={task.result_link}
            target="_blank"
            rel="noopener noreferrer"
            className="truncate text-sky-700 underline decoration-sky-500/50 underline-offset-2 hover:text-sky-900 dark:text-sky-300 dark:decoration-sky-400/50 dark:hover:text-sky-200"
          >
            {task.result_link}
          </a>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-300" />
        </div>
      )}
    </div>
  );
});
