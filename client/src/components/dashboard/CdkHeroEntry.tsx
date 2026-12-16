import * as React from 'react';
import { ArrowRight, KeyRound, ListChecks } from 'lucide-react';
import { GlassActionButton } from '@/components/liquid-glass/glass-action-button';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { PasteButton } from '@/components/ui/PasteButton';
import { useLanguage } from '@/contexts/LanguageContext';
import { parseCardKeysInput } from '@/lib/taskUtils';
import {
  LIQUID_SWEEP_TUNE,
  LIQUID_WAVE_COLORS,
  useWarmSweep,
} from '@/lib/sweepConfig';
import { cn } from '@/lib/utils';

interface CdkHeroEntryProps {
  cdkInput: string;
  onCdkInputChange: (value: string) => void;
  verifying: boolean;
  onPrepareVerify: () => Promise<() => void>;
  onOpenBatchCheck?: () => void;
}

export function CdkHeroEntry({
  cdkInput,
  onCdkInputChange,
  verifying,
  onPrepareVerify,
  onOpenBatchCheck,
}: CdkHeroEntryProps) {
  const { t } = useLanguage();
  const cdkFieldWrapRef = React.useRef<HTMLDivElement | null>(null);
  const pendingCommitRef = React.useRef<(() => void) | null>(null);
  useWarmSweep('verifyCdkActionBtn', 'center');

  const parsedKeys = React.useMemo(
    () => parseCardKeysInput(cdkInput),
    [cdkInput]
  );
  const isMultiKeyInput = parsedKeys.length > 1;

  const heroSteps = [
    {
      num: '01',
      text: t('hero_step1'),
      pill: 'border-slate-900/12 bg-slate-900/[0.05] text-slate-800 dark:border-white/20 dark:bg-white/10 dark:text-white/90',
    },
    {
      num: '02',
      text: t('hero_step2'),
      pill: 'border-sky-500/30 bg-sky-500/12 text-sky-700 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200',
    },
    {
      num: '03',
      text: t('hero_step3'),
      pill: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-200',
    },
  ];

  const handleAction = async () => {
    const commit = await onPrepareVerify();
    pendingCommitRef.current = commit;
  };

  const handleSweepChange = () => {
    const commit = pendingCommitRef.current;
    pendingCommitRef.current = null;
    commit?.();
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 items-center px-3 py-6 sm:px-6 sm:py-12">
      <div className="grid w-full grid-cols-1 items-stretch gap-5 sm:gap-6 lg:grid-cols-12">
        <Card className="order-2 lg:order-1 lg:col-span-7">
          <div className="flex h-full flex-col justify-between overflow-hidden rounded-[inherit]">
            <div className="space-y-4 p-5 sm:space-y-5 sm:p-8">
              <Badge
                variant="default"
                className="px-3 py-1 font-mono text-[11px] sm:text-xs"
              >
                {t('hero_badge')}
              </Badge>
              <h1 className="text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                {t('hero_title')}
              </h1>
              <p className="max-w-xl text-sm font-medium leading-relaxed text-slate-600 sm:text-base dark:text-white/70">
                {t('hero_desc')}
              </p>
            </div>

            <div className="grid grid-cols-1 divide-y divide-slate-900/10 border-t border-slate-900/10 bg-slate-900/[0.02] sm:grid-cols-3 sm:divide-x sm:divide-y-0 dark:divide-white/10 dark:border-white/10 dark:bg-white/[0.025]">
              {heroSteps.map((step) => (
                <div
                  key={step.num}
                  className="flex items-center gap-3 p-4 sm:flex-col sm:items-start sm:justify-between sm:gap-3 sm:p-5"
                >
                  <span
                    className={cn(
                      'inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-bold',
                      step.pill
                    )}
                  >
                    {step.num}
                  </span>
                  <p className="text-xs font-semibold leading-snug text-slate-700 dark:text-white/85">
                    {step.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="order-1 lg:order-2 lg:col-span-5">
          <div className="flex h-full flex-col overflow-hidden rounded-[inherit]">
            <div className="flex items-center justify-between border-b border-slate-900/10 bg-sky-500/[0.08] px-5 py-3.5 sm:px-6 sm:py-4 dark:border-white/10 dark:bg-sky-500/10">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-500/25 bg-sky-500/12 text-sky-600 sm:h-9 sm:w-9 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-300">
                  <KeyRound className="h-4 w-4" />
                </span>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                  {t('enter_cdk')}
                </h2>
              </div>
              <Badge variant="neutral" className="font-mono text-[11px]">
                CDK
              </Badge>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                document.getElementById('verifyCdkActionBtn')?.click();
              }}
              className="flex flex-1 flex-col justify-center space-y-4 p-5 sm:p-6"
            >
              <div className="space-y-2" ref={cdkFieldWrapRef}>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="cdkInput"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-white/65"
                  >
                    {t('card_key')}
                  </label>
                  <div className="flex items-center gap-1.5">
                    {isMultiKeyInput && (
                      <Badge variant="cyan" className="font-mono text-[10px]">
                        {t('multi_cards_detected', { count: parsedKeys.length })}
                      </Badge>
                    )}
                    <PasteButton
                      size="sm"
                      onPaste={(text) => {
                        onCdkInputChange(text.trim());
                        cdkFieldWrapRef.current
                          ?.querySelector('textarea')
                          ?.focus();
                      }}
                    />
                  </div>
                </div>
                <Textarea
                  id="cdkInput"
                  rows={isMultiKeyInput ? 4 : 2}
                  value={cdkInput}
                  onChange={(e) => onCdkInputChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !isMultiKeyInput) {
                      e.preventDefault();
                      document.getElementById('verifyCdkActionBtn')?.click();
                    }
                  }}
                  placeholder={t('cdk_placeholder_multi')}
                  className="font-mono text-xs sm:text-sm"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>

              <GlassActionButton
                id="verifyCdkActionBtn"
                material="tinted"
                size="lg"
                aria-label={
                  isMultiKeyInput
                    ? t('verify_cards_multi', { count: parsedKeys.length })
                    : t('verify_card')
                }
                disabled={verifying || parsedKeys.length === 0}
                pendingLabel={t('verifying')}
                successLabel={t('verified_card_label')}
                errorLabel={
                  isMultiKeyInput
                    ? t('verify_cards_multi', { count: parsedKeys.length })
                    : t('verify_card')
                }
                onAction={handleAction}
                icon={<ArrowRight className="h-4 w-4" />}
                sweep={{
                  from: 'center',
                  colors: LIQUID_WAVE_COLORS,
                  tune: LIQUID_SWEEP_TUNE,
                  change: handleSweepChange,
                }}
                className="w-full justify-between bg-[#0088ff] text-white transition-colors duration-300 disabled:!opacity-70 data-[state=success]:bg-emerald-500 data-[state=success]:text-white"
              >
                {isMultiKeyInput
                  ? t('verify_cards_multi', { count: parsedKeys.length })
                  : t('verify_card')}
              </GlassActionButton>

              {onOpenBatchCheck && (
                <Button
                  type="button"
                  variant="neutral"
                  size="default"
                  onClick={onOpenBatchCheck}
                  className="w-full"
                >
                  <ListChecks className="h-4 w-4" />
                  <span>{t('batch_check_btn')}</span>
                </Button>
              )}
            </form>

            <div className="border-t border-slate-900/10 bg-slate-900/[0.02] px-5 py-3 text-xs font-medium text-slate-600 sm:px-6 dark:border-white/10 dark:bg-white/[0.02] dark:text-white/60">
              {t('enter_to_start')}
            </div>
          </div>
        </Card>
      </div>
    </main>
  );
}
