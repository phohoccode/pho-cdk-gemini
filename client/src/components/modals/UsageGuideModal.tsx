import * as React from 'react';
import {
  Globe,
  AlertCircle,
  ShieldCheck,
  CreditCard,
  Users,
  ExternalLink,
} from 'lucide-react';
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

  const prepSections = [
    {
      icon: ShieldCheck,
      title: t('guide_2fa_title'),
      bg: 'bg-nb-cyan/40',
      links: [
        { label: 'Google Security', href: 'https://myaccount.google.com/security' },
        { label: '2fa.live', href: 'https://2fa.live/' },
      ],
      items: [t('guide_2fa_1'), t('guide_2fa_2'), t('guide_2fa_3'), t('guide_2fa_4')],
    },
    {
      icon: CreditCard,
      title: t('guide_pay_title'),
      bg: 'bg-nb-yellow/60',
      links: [
        { label: 'payments.google.com', href: 'https://payments.google.com/' },
      ],
      items: [t('guide_pay_1'), t('guide_pay_2'), t('guide_pay_3')],
    },
    {
      icon: Users,
      title: t('guide_fam_title'),
      bg: 'bg-nb-lime/45',
      links: [
        {
          label: 'Family Group',
          href: 'https://myaccount.google.com/family/details',
        },
      ],
      items: [t('guide_fam_1'), t('guide_fam_2')],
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
            <DialogTitle className="text-xl font-bold sm:text-2xl">
              {t('guide')}
            </DialogTitle>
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

        {/* Quick 4-step workflow */}
        <div className="space-y-2.5">
          {steps.map((step) => (
            <div
              key={step.num}
              className="flex items-start gap-3 rounded-[5px] border-2 border-black bg-background p-2.5 sm:p-3"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] border-2 border-black bg-nb-yellow text-xs font-bold shadow-[2px_2px_0px_0px_#000] sm:h-7 sm:w-7 sm:text-sm">
                {step.num}
              </span>
              <div>
                <h4 className="text-xs font-bold sm:text-sm">{step.title}</h4>
                <p className="mt-0.5 text-xs font-medium leading-relaxed text-neutral-800">
                  {step.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Detailed Account Preparation */}
        <div className="space-y-3 rounded-[6px] border-2 border-black bg-white p-3.5 shadow-[3px_3px_0px_0px_#000]">
          <div className="flex items-center gap-2 text-sm font-bold sm:text-base">
            <AlertCircle className="h-5 w-5 shrink-0 text-black" />
            <span>{t('guide_warning_title')}</span>
          </div>

          <div className="space-y-2.5">
            {prepSections.map(({ icon: Icon, title, bg, links, items }) => (
              <div
                key={title}
                className="overflow-hidden rounded-[5px] border-2 border-black bg-background"
              >
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border-b-2 border-black px-3 py-2 ${bg}`}
                >
                  <span className="flex items-center gap-1.5 text-xs font-bold sm:text-sm">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{title}</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {links.map((lnk) => (
                      <a
                        key={lnk.href}
                        href={lnk.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-[4px] border border-black bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-black hover:bg-nb-yellow"
                      >
                        <span>{lnk.label}</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ))}
                  </div>
                </div>
                <ol className="list-decimal space-y-1 px-7 py-2.5 text-xs font-medium leading-relaxed text-neutral-900">
                  {items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>

          <Alert variant="warning" className="py-2.5 text-xs font-bold leading-relaxed">
            <span>{t('guide_runtime_note')}</span>
          </Alert>
        </div>

        {/* Ack checkboxes */}
        <div className="space-y-2 rounded-[5px] border-2 border-black bg-neutral-50 p-3">
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold sm:text-sm">
            <Checkbox
              checked={acknowledged}
              onCheckedChange={(v) => setAcknowledged(Boolean(v))}
            />
            <span>{t('guide_ack')}</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-neutral-700">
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
