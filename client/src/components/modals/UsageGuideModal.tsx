import * as React from 'react';
import { Globe, Play, AlertCircle, ExternalLink } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Alert } from '@/components/ui/Alert';
import { useLanguage } from '@/contexts/LanguageContext';

interface UsageGuideModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  requireConfirm?: boolean;
}

const GUIDE_HIDE_KEY = 'pixel_guide_dont_show';

export function shouldAutoOpenGuide(): boolean {
  return localStorage.getItem(GUIDE_HIDE_KEY) !== '1';
}

export function UsageGuideModal({
  open,
  onOpenChange,
  requireConfirm = false,
}: UsageGuideModalProps) {
  const { lang, toggleLanguage, t } = useLanguage();
  const [acknowledged, setAcknowledged] = React.useState(!requireConfirm);
  const [dontShowAgain, setDontShowAgain] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setAcknowledged(!requireConfirm);
    }
  }, [open, requireConfirm]);

  const handleClose = () => {
    if (!acknowledged) return;
    if (dontShowAgain) {
      localStorage.setItem(GUIDE_HIDE_KEY, '1');
    }
    onOpenChange(false);
  };

  const steps = [
    {
      num: 1,
      title: t('guide_step1_title'),
      desc: t('guide_step1_desc'),
    },
    {
      num: 2,
      title: t('guide_step2_title'),
      desc: `${t('full_sub')}: ${t('full_sub_desc')}`,
    },
    {
      num: 3,
      title: t('guide_step3_title'),
      desc: t('guide_step3_desc'),
    },
    {
      num: 4,
      title: t('guide_step4_title'),
      desc: t('guide_step4_desc'),
    },
  ];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !acknowledged) return;
        if (!next) handleClose();
      }}
    >
      <DialogContent
        className="max-w-2xl"
        closeDisabled={!acknowledged}
        onEscapeKeyDown={(e) => {
          if (!acknowledged) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (!acknowledged) e.preventDefault();
        }}
      >
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="text-2xl font-bold">{t('guide')}</DialogTitle>
            <Button
              type="button"
              variant="neutral"
              size="sm"
              onClick={toggleLanguage}
            >
              <Globe className="h-4 w-4" />
              <span className="font-mono uppercase">{lang}</span>
            </Button>
          </div>
        </DialogHeader>

        <div className="space-y-3">
          {steps.map((step) => (
            <div
              key={step.num}
              className="flex items-start gap-3 rounded-[5px] border-2 border-black bg-background p-3"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] border-2 border-black bg-nb-yellow text-sm font-bold shadow-[2px_2px_0px_0px_#000]">
                {step.num}
              </span>
              <div>
                <h4 className="text-sm font-bold">{step.title}</h4>
                <p className="mt-0.5 text-xs font-medium leading-relaxed text-neutral-800 sm:text-sm">
                  {step.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        <Alert variant="warning" className="flex-col gap-2">
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <span>{t('guide_warning_title')}</span>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs font-medium leading-relaxed sm:text-sm">
            <li>{t('guide_warning_1')}</li>
            <li>{t('guide_warning_2')}</li>
            <li>{t('guide_warning_3')}</li>
          </ul>
        </Alert>

        <a
          href="https://www.youtube.com/watch?v=2v-vqxvYa7o"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-[5px] border-2 border-black bg-nb-pink p-3.5 text-black shadow-[4px_4px_0px_0px_#000] transition-all hover:translate-x-[4px] hover:translate-y-[4px] hover:shadow-none"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[5px] border-2 border-black bg-white">
            <Play className="h-5 w-5 fill-black" />
          </span>
          <div className="min-w-0 flex-1">
            <strong className="block text-sm font-bold">
              {t('guide_video_title')}
            </strong>
            <span className="block text-xs font-medium text-neutral-900">
              {t('guide_upgrade_video_link')}
            </span>
          </div>
          <ExternalLink className="h-5 w-5 shrink-0" />
        </a>

        <div className="space-y-2.5 rounded-[5px] border-2 border-black bg-neutral-50 p-3.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold">
            <Checkbox
              checked={acknowledged}
              onCheckedChange={(v) => setAcknowledged(Boolean(v))}
            />
            <span>{t('guide_ack')}</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-neutral-700 sm:text-sm">
            <Checkbox
              checked={dontShowAgain}
              onCheckedChange={(v) => setDontShowAgain(Boolean(v))}
            />
            <span>{t('guide_dont_show')}</span>
          </label>
          {!acknowledged && (
            <p className="text-xs font-bold text-red-600">{t('guide_required')}</p>
          )}
        </div>

        <Button
          type="button"
          variant="lime"
          size="lg"
          disabled={!acknowledged}
          onClick={handleClose}
          className="w-full"
        >
          {t('guide_continue')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
