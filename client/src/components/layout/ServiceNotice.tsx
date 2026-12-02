import { Megaphone, X } from 'lucide-react';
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
    <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6">
      <aside
        aria-labelledby="serviceNoticeTitle"
        className="flex flex-col justify-between gap-3 rounded-[5px] border-2 border-black bg-nb-yellow p-4 shadow-[4px_4px_0px_0px_#000] sm:flex-row sm:items-center"
      >
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] border-2 border-black bg-white">
            <Megaphone className="h-4 w-4" />
          </div>
          <div>
            <strong id="serviceNoticeTitle" className="block text-sm font-bold">
              {t('service_notice')}
            </strong>
            <p className="text-sm font-medium text-neutral-900">{text}</p>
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
    </div>
  );
}
