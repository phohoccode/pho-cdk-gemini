import * as React from 'react';
import { ListChecks, RefreshCw, ArrowUpRight } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PasteButton } from '@/components/ui/PasteButton';
import { useToast } from '@/components/ui/Toast';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  api,
  ApiError,
  type G3mBatchCheckResponse,
  type G3mBatchCheckResultItem,
} from '@/lib/api';
import { localizeErrorCode, localizeUpstreamMessage } from '@/lib/localize';
import { cn } from '@/lib/utils';

interface BatchCheckModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectCardKey?: (cardKey: string) => void;
}

function getCategoryBadgeVariant(
  category: string
): 'lime' | 'cyan' | 'yellow' | 'red' | 'neutral' {
  if (category === 'available') return 'lime';
  if (category === 'active') return 'cyan';
  if (category === 'refunded') return 'yellow';
  if (category === 'invalid') return 'red';
  return 'neutral';
}

export function BatchCheckModal({
  open,
  onOpenChange,
  onSelectCardKey,
}: BatchCheckModalProps) {
  const { lang, t } = useLanguage();
  const { pushToast } = useToast();
  const [cdksText, setCdksText] = React.useState('');
  const [submittedCdks, setSubmittedCdks] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [response, setResponse] = React.useState<G3mBatchCheckResponse | null>(
    null
  );

  const parsedCdks = React.useMemo(
    () =>
      cdksText
        .split(/[\r\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [cdksText]
  );

  const runCheck = React.useCallback(
    async (cdks: string[], cursor = 0, silent = false) => {
      if (cdks.length === 0 || cdks.length > 200) {
        pushToast(t('batch_invalid_count'), 'error');
        return;
      }
      if (!silent) setLoading(true);
      try {
        const res = await api.batchCheckG3mCards(cdks, cursor);
        setSubmittedCdks(cdks);
        setResponse(res);
      } catch (err) {
        if (!silent) {
          pushToast(
            err instanceof ApiError
              ? localizeErrorCode(err.errorCode, err.message, lang)
              : err instanceof Error
              ? localizeUpstreamMessage(err.message, lang)
              : t('verify_failed'),
            'error'
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [lang, pushToast, t]
  );

  React.useEffect(() => {
    if (!open || !response?.has_active || submittedCdks.length === 0) return;
    const timer = setTimeout(() => {
      void runCheck(submittedCdks, response.next_cursor ?? 0, true);
    }, 10000);
    return () => clearTimeout(timer);
  }, [open, response, submittedCdks, runCheck]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setResponse(null);
      setSubmittedCdks([]);
    }
    onOpenChange(nextOpen);
  };

  const getCategoryLabel = (category: string) => {
    if (category === 'available') return t('batch_cat_available');
    if (category === 'active') return t('batch_cat_active');
    if (category === 'used') return t('batch_cat_used');
    if (category === 'refunded') return t('batch_cat_refunded');
    if (category === 'invalid') return t('batch_cat_invalid');
    return category;
  };

  const resolveOriginalCdk = (item: G3mBatchCheckResultItem): string | null => {
    const idx = item.line - 1;
    if (idx >= 0 && idx < submittedCdks.length) {
      return submittedCdks[idx];
    }
    return null;
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ListChecks className="h-5 w-5 text-sky-600 dark:text-sky-300" />
            <span>{t('batch_check_title')}</span>
          </DialogTitle>
          <DialogDescription>{t('batch_check_desc')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2.5">
            <Textarea
              rows={4}
              value={cdksText}
              onChange={(e) => setCdksText(e.target.value)}
              placeholder={t('batch_check_placeholder')}
              className="font-mono text-xs"
              spellCheck={false}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs font-bold text-slate-600 dark:text-white/65">
                {parsedCdks.length} / 200
              </span>
              <div className="flex items-center gap-2">
                <PasteButton
                  size="sm"
                  onPaste={(text) => setCdksText(text.trim())}
                />
                {response && submittedCdks.length > 0 && (
                  <Button
                    type="button"
                    variant="neutral"
                    size="sm"
                    disabled={loading}
                    onClick={() =>
                      void runCheck(submittedCdks, response.next_cursor ?? 0)
                    }
                  >
                    <RefreshCw
                      className={cn('h-3.5 w-3.5', loading && 'animate-spin')}
                    />
                    <span>{t('batch_check_refresh')}</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="lime"
                  size="sm"
                  disabled={
                    loading || parsedCdks.length === 0 || parsedCdks.length > 200
                  }
                  onClick={() => void runCheck(parsedCdks, 0)}
                >
                  <ListChecks className="h-3.5 w-3.5" />
                  <span>
                    {loading ? t('batch_checking') : t('batch_check_run')}
                  </span>
                </Button>
              </div>
            </div>
          </div>

          {response && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="neutral" className="font-mono text-[11px]">
                  {t('batch_summary_total')}: {response.summary?.total ?? response.total}
                </Badge>
                <Badge variant="lime" className="font-mono text-[11px]">
                  {t('batch_summary_available')}: {response.summary?.available ?? 0}
                </Badge>
                <Badge variant="cyan" className="font-mono text-[11px]">
                  {t('batch_summary_active')}: {response.summary?.active ?? 0}
                </Badge>
                <Badge variant="yellow" className="font-mono text-[11px]">
                  {t('batch_summary_refunded')}: {response.summary?.refunded ?? 0}
                </Badge>
                <Badge variant="neutral" className="font-mono text-[11px]">
                  {t('batch_summary_used')}: {response.summary?.used ?? 0}
                </Badge>
                <Badge variant="red" className="font-mono text-[11px]">
                  {t('batch_summary_invalid')}: {response.summary?.invalid ?? 0}
                </Badge>
              </div>

              {response.has_active && (
                <p className="font-mono text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                  {t('batch_polling_active')}
                </p>
              )}

              <div className="max-h-72 divide-y divide-slate-900/10 overflow-y-auto rounded-2xl border border-slate-900/10 bg-slate-900/[0.025] dark:divide-white/10 dark:border-white/12 dark:bg-white/[0.03]">
                {response.results.map((item) => {
                  const rawKey = resolveOriginalCdk(item);
                  const lt = item.latest_task;
                  return (
                    <div
                      key={`${item.line}-${item.key_mask || item.category}`}
                      className="cv-auto flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs transition-colors hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.03]"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-slate-500 dark:text-white/50">
                            #{item.line}
                          </span>
                          <code className="font-mono font-bold text-slate-900 dark:text-white">
                            {item.key_mask || rawKey || '—'}
                          </code>
                          <Badge
                            variant={getCategoryBadgeVariant(item.category)}
                            className="text-[10px]"
                          >
                            {getCategoryLabel(item.category)}
                          </Badge>
                          {item.ok && (
                            <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-white/75">
                              {item.remaining ?? 0} / {item.total ?? 0}
                            </span>
                          )}
                        </div>
                        {lt && (
                          <p className="font-mono text-[11px] text-slate-600 dark:text-white/60">
                            {lt.email || `#${lt.task_id}`} · {lt.status}
                            {lt.queue_position != null && lt.queue_position > 0
                              ? ` #${lt.queue_position}${
                                  lt.queue_total ? `/${lt.queue_total}` : ''
                                }`
                              : ''}
                            {lt.eta_min_minutes != null && lt.eta_max_minutes != null
                              ? ` · ${t('eta_range', {
                                  min: lt.eta_min_minutes,
                                  max: lt.eta_max_minutes,
                                })}`
                              : ''}
                          </p>
                        )}
                        {!item.ok && (item.error_code || item.message) && (
                          <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                            {localizeErrorCode(item.error_code, item.message, lang)}
                          </p>
                        )}
                      </div>

                      {item.ok && rawKey && onSelectCardKey && (
                        <Button
                          type="button"
                          variant="yellow"
                          size="sm"
                          pull={false}
                          onClick={() => {
                            onSelectCardKey(rawKey);
                            handleOpenChange(false);
                          }}
                        >
                          <span>{t('batch_use_key')}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
