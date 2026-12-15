import { Megaphone, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';

interface ServiceNoticeProps {
  enabled: boolean;
  text: string;
  dismissed: boolean;
  onDismiss: () => void;
}

export function ServiceNotice({
  enabled,
  text,
  dismissed,
  onDismiss,
}: ServiceNoticeProps) {
  const { t } = useLanguage();

  if (!enabled || !text || dismissed) return null;

  return (
    <div className="mx-auto mt-3 w-full max-w-7xl px-3 sm:px-6">
      <Card className="rounded-2xl border-sky-500/25 p-3.5 sm:p-4 dark:border-sky-400/25">
        <aside
          aria-labelledby="serviceNoticeTitle"
          className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/12 text-sky-600 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-300">
              <Megaphone className="h-4 w-4" />
            </div>
            <div>
              <strong
                id="serviceNoticeTitle"
                className="block text-sm font-bold text-slate-900 dark:text-white"
              >
                {t('service_notice')}
              </strong>
              <p className="text-sm font-medium text-slate-600 dark:text-white/75">
                {text}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="neutral"
            size="sm"
            onClick={onDismiss}
            className="shrink-0 self-end sm:self-center"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t('notice_dismiss')}</span>
          </Button>
        </aside>
      </Card>
    </div>
  );
}
