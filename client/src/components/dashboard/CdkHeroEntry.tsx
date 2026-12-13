import * as React from 'react';
import { KeyRound, ArrowRight, ListChecks } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { PasteButton } from '@/components/ui/PasteButton';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

interface CdkHeroEntryProps {
  cdkInput: string;
  onCdkInputChange: (value: string) => void;
  verifying: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onOpenBatchCheck?: () => void;
}

export function CdkHeroEntry({
  cdkInput,
  onCdkInputChange,
  verifying,
  onSubmit,
  onOpenBatchCheck,
}: CdkHeroEntryProps) {
  const { t } = useLanguage();
  const cdkInputRef = React.useRef<HTMLInputElement | null>(null);

  const heroSteps = [
    { num: '01', text: t('hero_step1'), bg: 'bg-white' },
    { num: '02', text: t('hero_step2'), bg: 'bg-nb-yellow' },
    { num: '03', text: t('hero_step3'), bg: 'bg-nb-lime' },
  ];

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 items-center px-3 py-5 sm:px-6 sm:py-10">
      <div className="grid w-full grid-cols-1 items-stretch gap-4 sm:gap-6 lg:grid-cols-12">
        <Card className="order-2 flex flex-col justify-between overflow-hidden bg-white lg:order-1 lg:col-span-7">
          <div className="space-y-3 p-4 sm:space-y-4 sm:p-8">
            <Badge
              variant="yellow"
              className="px-2.5 py-0.5 font-mono text-[11px] sm:px-3 sm:py-1 sm:text-xs"
            >
              {t('hero_badge')}
            </Badge>
            <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-4xl">
              {t('hero_title')}
            </h1>
            <p className="max-w-xl text-sm font-medium leading-relaxed text-neutral-700 sm:text-base">
              {t('hero_desc')}
            </p>
          </div>

          <div className="grid grid-cols-1 divide-y-2 divide-black border-t-2 border-black bg-background sm:grid-cols-3 sm:divide-x-2 sm:divide-y-0">
            {heroSteps.map((step) => (
              <div
                key={step.num}
                className="flex items-center gap-3 p-3.5 sm:flex-col sm:items-start sm:justify-between sm:gap-2.5 sm:p-4"
              >
                <span
                  className={cn(
                    'inline-flex h-7 w-10 shrink-0 items-center justify-center rounded-[4px] border-2 border-black font-mono text-xs font-bold',
                    step.bg
                  )}
                >
                  {step.num}
                </span>
                <p className="text-xs font-bold leading-snug">{step.text}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="order-1 flex flex-col overflow-hidden bg-white lg:order-2 lg:col-span-5">
          <div className="flex items-center justify-between border-b-2 border-black bg-nb-yellow px-4 py-3 sm:px-6 sm:py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[5px] border-2 border-black bg-white sm:h-9 sm:w-9">
                <KeyRound className="h-4 w-4" />
              </span>
              <h2 className="text-base font-bold sm:text-lg">{t('enter_cdk')}</h2>
            </div>
            <Badge variant="neutral" className="font-mono text-[11px]">
              CDK
            </Badge>
          </div>

          <form
            onSubmit={onSubmit}
            className="flex flex-1 flex-col justify-center space-y-4 p-4 sm:p-6"
          >
            <div className="space-y-2">
              <label
                htmlFor="cdkInput"
                className="block text-xs font-bold uppercase tracking-wider text-neutral-700"
              >
                {t('card_key')}
              </label>
              <div className="relative">
                <Input
                  ref={cdkInputRef}
                  id="cdkInput"
                  value={cdkInput}
                  onChange={(e) => onCdkInputChange(e.target.value)}
                  placeholder={t('cdk_placeholder')}
                  className="h-12 pr-12 font-mono text-sm"
                  autoComplete="off"
                  spellCheck={false}
                />
                <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center">
                  <PasteButton
                    size="md"
                    onPaste={(text) => {
                      onCdkInputChange(text.trim());
                      cdkInputRef.current?.focus();
                    }}
                    className="pointer-events-auto"
                  />
                </div>
              </div>
            </div>

            <Button
              type="submit"
              variant="default"
              size="lg"
              disabled={verifying || !cdkInput.trim()}
              className="w-full justify-between px-5"
            >
              <span>{verifying ? t('verifying') : t('verify_card')}</span>
              <ArrowRight className="h-5 w-5" />
            </Button>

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

          <div className="border-t-2 border-black bg-background px-4 py-3 text-xs font-medium text-neutral-800 sm:px-6">
            {t('enter_to_start')}
          </div>
        </Card>
      </div>
    </main>
  );
}
