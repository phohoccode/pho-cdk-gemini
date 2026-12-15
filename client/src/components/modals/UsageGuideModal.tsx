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
      tint: 'bg-sky-500/10 text-sky-800 dark:text-sky-200',
      links: [
        { label: 'Google Security', href: 'https://myaccount.google.com/security' },
        { label: '2fa.live', href: 'https://2fa.live/' },
      ],
      items: [t('guide_2fa_1'), t('guide_2fa_2'), t('guide_2fa_3'), t('guide_2fa_4')],
    },
    {
      icon: CreditCard,
      title: t('guide_pay_title'),
      tint: 'bg-amber-500/10 text-amber-800 dark:text-amber-200',
      links: [
        { label: 'payments.google.com', href: 'https://payments.google.com/' },
      ],
      items: [t('guide_pay_1'), t('guide_pay_2'), t('guide_pay_3')],
    },
    {
      icon: Users,
      title: t('guide_fam_title'),
      tint: 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200',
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
      dismissible={acknowledged}
      onOpenChange={(next) => {
        if (!next && !acknowledged) return;
        if (!next) handleClose();
      }}
    >
      <DialogContent className="max-w-2xl" closeDisabled={!acknowledged}>
        <DialogHeader>
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="!text-xl !font-bold sm:!text-2xl">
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
        <div className="divide-y divide-slate-900/10 overflow-hidden rounded-2xl border border-slate-900/10 bg-slate-900/[0.025] dark:divide-white/10 dark:border-white/12 dark:bg-white/[0.03]">
          {steps.map((step) => (
            <div key={step.num} className="flex items-start gap-3 p-3.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-sky-500/35 bg-sky-500/12 text-xs font-bold text-sky-700 sm:h-7 sm:w-7 sm:text-sm dark:border-sky-400/40 dark:bg-sky-400/15 dark:text-sky-200">
                {step.num}
              </span>
              <div>
                <h4 className="text-xs font-bold text-slate-900 sm:text-sm dark:text-white">
                  {step.title}
                </h4>
                <p className="mt-0.5 text-xs font-medium leading-relaxed text-slate-600 dark:text-white/70">
                  {step.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Detailed Account Preparation */}
        <div className="space-y-3 border-t border-slate-900/10 pt-4 dark:border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 sm:text-base dark:text-white">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-300" />
            <span>{t('guide_warning_title')}</span>
          </div>

          <div className="divide-y divide-slate-900/10 overflow-hidden rounded-2xl border border-slate-900/10 bg-slate-900/[0.025] dark:divide-white/10 dark:border-white/12 dark:bg-white/[0.03]">
            {prepSections.map(({ icon: Icon, title, tint, links, items }) => (
              <div key={title}>
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 border-b border-slate-900/10 px-3.5 py-2.5 dark:border-white/10 ${tint}`}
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
                        className="inline-flex items-center gap-1 rounded-full border border-slate-900/12 bg-white/85 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-800 transition-colors hover:bg-sky-500/15 hover:text-sky-900 dark:border-white/15 dark:bg-white/[0.08] dark:text-white/90 dark:hover:bg-sky-500/25 dark:hover:text-white"
                      >
                        <span>{lnk.label}</span>
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ))}
                  </div>
                </div>
                <ol className="list-decimal space-y-1 px-7 py-3 text-xs font-medium leading-relaxed text-slate-700 dark:text-white/80">
                  {items.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>

          <Alert
            variant="warning"
            className="py-2.5 text-xs font-semibold leading-relaxed"
          >
            <span>{t('guide_runtime_note')}</span>
          </Alert>
        </div>

        {/* Ack checkboxes */}
        <div className="space-y-2.5 border-t border-slate-900/10 pt-3.5 dark:border-white/10">
          <div className="flex items-center gap-2.5 text-xs font-bold sm:text-sm">
            <Checkbox
              checked={acknowledged}
              onCheckedChange={(v) => setAcknowledged(Boolean(v))}
              label={t('guide_ack')}
            />
          </div>
          <div className="flex items-center gap-2.5 text-xs font-medium">
            <Checkbox
              checked={dontShowAgain}
              onCheckedChange={(v) => setDontShowAgain(Boolean(v))}
              label={t('guide_dont_show')}
            />
          </div>
          {!acknowledged && (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">
              {t('guide_required')}
            </p>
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
