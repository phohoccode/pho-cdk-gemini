import * as React from 'react';
import {
  Plus,
  AlertTriangle,
  Copy,
  CheckCircle2,
  RefreshCw,
  Scissors,
} from 'lucide-react';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { GlassFieldInput, Input, Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { PasteButton } from '@/components/ui/PasteButton';
import { useToast } from '@/components/ui/Toast';
import { useLanguage } from '@/contexts/LanguageContext';
import type { CdkProvider, G3mSplitKeyItem } from '@/lib/api';
import { cn } from '@/lib/utils';

type G3mCdkActionTab = 'merge' | 'replace' | 'split';

interface RechargeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  provider?: CdkProvider;
  remainingQuota?: number;
  onRecharge: (sourceCardKey: string) => Promise<{ newCardKey?: string } | void>;
  onReplace?: () => Promise<{ newCardKey?: string } | void>;
  onSplit?: (
    payload: { quantity: number } | { parts: number[] }
  ) => Promise<G3mSplitKeyItem[] | void>;
}

const TITLE_PILL =
  'rounded-full border border-sky-500/25 bg-sky-500/12 px-2.5 py-0.5 text-sm text-sky-700 dark:border-sky-400/35 dark:bg-sky-400/15 dark:text-sky-200';

export function RechargeModal({
  open,
  onOpenChange,
  provider = 'legacy',
  remainingQuota = 0,
  onRecharge,
  onReplace,
  onSplit,
}: RechargeModalProps) {
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [activeTab, setActiveTab] = React.useState<G3mCdkActionTab>('merge');
  const [sourceKey, setSourceKey] = React.useState('');
  const [splitMode, setSplitMode] = React.useState<'equal' | 'custom'>('equal');
  const [splitQuantity, setSplitQuantity] = React.useState('2');
  const [splitPartsText, setSplitPartsText] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [resultMode, setResultMode] = React.useState<G3mCdkActionTab | null>(
    null
  );
  const [resultKey, setResultKey] = React.useState('');
  const [splitResultKeys, setSplitResultKeys] = React.useState<G3mSplitKeyItem[]>(
    []
  );

  const isG3m = provider === 'g3m';
  const maxEqualQuantity = Math.min(100, Math.max(2, remainingQuota));

  const parsedParts = React.useMemo(
    () =>
      splitPartsText
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => Number(s)),
    [splitPartsText]
  );

  const equalQtyNum = Number(splitQuantity);
  const isEqualValid =
    Number.isInteger(equalQtyNum) &&
    equalQtyNum >= 2 &&
    equalQtyNum <= 100 &&
    (remainingQuota <= 0 || equalQtyNum <= remainingQuota);

  const isCustomValid =
    parsedParts.length >= 2 &&
    parsedParts.length <= 100 &&
    parsedParts.every((n) => Number.isInteger(n) && n > 0) &&
    (remainingQuota <= 0 ||
      parsedParts.reduce((sum, n) => sum + n, 0) === remainingQuota);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setResultMode(null);
      setResultKey('');
      setSplitResultKeys([]);
      setSourceKey('');
      setActiveTab('merge');
      setSplitMode('equal');
      setSplitQuantity('2');
      setSplitPartsText('');
    }
    onOpenChange(nextOpen);
  };

  const handleMergeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceKey.trim()) return;
    setLoading(true);
    try {
      const result = await onRecharge(sourceKey.trim());
      setSourceKey('');
      if (result && result.newCardKey) {
        setResultMode('merge');
        setResultKey(result.newCardKey);
      } else {
        onOpenChange(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReplaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onReplace) return;
    setLoading(true);
    try {
      const result = await onReplace();
      if (result?.newCardKey) {
        setResultMode('replace');
        setResultKey(result.newCardKey);
      } else {
        onOpenChange(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSplitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSplit) return;
    const payload =
      splitMode === 'equal'
        ? { quantity: equalQtyNum }
        : { parts: parsedParts };
    setLoading(true);
    try {
      const keys = await onSplit(payload);
      if (keys && keys.length > 0) {
        setResultMode('split');
        setSplitResultKeys(keys);
      } else {
        onOpenChange(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopyText = async (value: string) => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    pushToast(t('copied'), 'success');
  };

  const renderTitle = () => {
    if (resultMode === 'merge') return t('merge_success_title');
    if (resultMode === 'replace') return t('replace_success_title');
    if (resultMode === 'split') return t('split_success_title');
    if (!isG3m) {
      return (
        <>
          {t('recharge_title_1')}{' '}
          <span className={TITLE_PILL}>{t('recharge_title_2')}</span>
        </>
      );
    }
    if (activeTab === 'replace') {
      return (
        <>
          {t('tab_replace')} <span className={TITLE_PILL}>G3M CDK</span>
        </>
      );
    }
    if (activeTab === 'split') {
      return (
        <>
          {t('tab_split')} <span className={TITLE_PILL}>G3M CDK</span>
        </>
      );
    }
    return (
      <>
        {t('merge_title_1')}{' '}
        <span className={TITLE_PILL}>{t('merge_title_2')}</span>
      </>
    );
  };

  const renderDescription = () => {
    if (resultMode === 'merge') return t('merge_new_key_note');
    if (resultMode === 'replace') return t('replace_new_key_note');
    if (resultMode === 'split') {
      return t('split_result_note', { count: splitResultKeys.length });
    }
    if (!isG3m) return t('recharge_desc');
    if (activeTab === 'replace') return t('replace_desc');
    if (activeTab === 'split') return t('split_desc');
    return t('merge_desc');
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{renderTitle()}</DialogTitle>
          <DialogDescription>{renderDescription()}</DialogDescription>
        </DialogHeader>

        {isG3m && !resultMode && (
          <GlassTabs<G3mCdkActionTab>
            aria-label="G3M CDK actions"
            size="md"
            value={activeTab}
            onValueChange={setActiveTab}
            highlightClassName="bg-white shadow-sm border border-slate-900/8 dark:bg-sky-500/30 dark:border-sky-300/30 dark:shadow-none"
            className="w-full *:flex-1 border border-slate-900/10 !bg-slate-900/[0.04] dark:border-white/10 dark:!bg-white/[0.04]"
            options={[
              { value: 'merge', label: t('tab_merge') },
              { value: 'replace', label: t('tab_replace') },
              { value: 'split', label: t('tab_split') },
            ]}
          />
        )}

        {resultMode === 'split' ? (
          <div className="space-y-3">
            <div className="max-h-60 divide-y divide-slate-900/10 overflow-y-auto rounded-2xl border border-slate-900/10 bg-slate-900/[0.025] dark:divide-white/10 dark:border-white/12 dark:bg-white/[0.03]">
              {splitResultKeys.map((item, idx) => (
                <div
                  key={item.cdk}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="neutral" className="font-mono text-[10px]">
                        #{idx + 1}
                      </Badge>
                      <Badge variant="lime" className="font-mono text-[10px]">
                        {item.remaining}
                      </Badge>
                    </div>
                    <code className="mt-1 block truncate font-mono text-xs font-bold text-slate-900 select-all dark:text-white">
                      {item.cdk}
                    </code>
                  </div>
                  <Button
                    type="button"
                    variant="neutral"
                    size="sm"
                    pull={false}
                    onClick={() => handleCopyText(item.cdk)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="lime"
                size="lg"
                onClick={() =>
                  handleCopyText(splitResultKeys.map((k) => k.cdk).join('\n'))
                }
              >
                <Copy className="h-4 w-4" />
                <span>{t('copy_all_keys')}</span>
              </Button>
              <Button
                type="button"
                variant="default"
                size="lg"
                onClick={() => handleOpenChange(false)}
              >
                {t('close_btn')}
              </Button>
            </div>
          </div>
        ) : resultKey ? (
          <div className="space-y-4">
            <Alert variant="success" className="py-2.5 text-xs font-semibold">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
              <span>{t('merge_new_key_label')}</span>
            </Alert>
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 dark:border-emerald-400/30">
              <code className="min-w-0 flex-1 break-all font-mono text-sm font-bold text-slate-900 select-all dark:text-white">
                {resultKey}
              </code>
              <Button
                type="button"
                variant="lime"
                size="sm"
                pull={false}
                onClick={() => handleCopyText(resultKey)}
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{t('copy_link')}</span>
              </Button>
            </div>
            <Button
              type="button"
              variant="default"
              size="lg"
              onClick={() => handleOpenChange(false)}
              className="w-full"
            >
              {t('close_btn')}
            </Button>
          </div>
        ) : isG3m && activeTab === 'replace' ? (
          <form onSubmit={handleReplaceSubmit} className="space-y-4">
            <Alert variant="warning" className="py-2.5 text-xs font-semibold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
              <span>{t('replace_warning')}</span>
            </Alert>
            <p className="font-mono text-xs font-semibold text-slate-600 dark:text-white/65">
              {t('split_available_hint', { remaining: remainingQuota })}
            </p>
            <Button
              type="submit"
              variant="lime"
              size="lg"
              disabled={loading || !onReplace}
              className="w-full"
            >
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
              <span>{t('confirm_replace')}</span>
            </Button>
          </form>
        ) : isG3m && activeTab === 'split' ? (
          <form onSubmit={handleSplitSubmit} className="space-y-4">
            <Alert variant="warning" className="py-2.5 text-xs font-semibold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
              <span>{t('split_warning')}</span>
            </Alert>

            <div className="flex items-center justify-between text-xs font-bold">
              <span className="font-mono text-slate-600 dark:text-white/65">
                {t('split_available_hint', { remaining: remainingQuota })}
              </span>
            </div>

            <GlassTabs<'equal' | 'custom'>
              aria-label="Split mode"
              size="sm"
              value={splitMode}
              onValueChange={setSplitMode}
              highlightClassName="bg-white shadow-sm border border-slate-900/8 dark:bg-cyan-500/30 dark:border-cyan-300/30 dark:shadow-none"
              className="w-full *:flex-1 border border-slate-900/10 !bg-slate-900/[0.04] dark:border-white/10 dark:!bg-white/[0.04]"
              options={[
                { value: 'equal', label: t('split_mode_equal') },
                { value: 'custom', label: t('split_mode_custom') },
              ]}
            />

            {splitMode === 'equal' ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="splitQuantityInput"
                  className="block text-xs font-bold text-slate-700 dark:text-white/80"
                >
                  {t('split_quantity_label')}
                </label>
                <Input
                  id="splitQuantityInput"
                  type="number"
                  min={2}
                  max={maxEqualQuantity}
                  value={splitQuantity}
                  onChange={(e) => setSplitQuantity(e.target.value)}
                  className="font-mono"
                />
                {!isEqualValid && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">
                    {t('split_invalid_equal', { max: maxEqualQuantity })}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <label
                  htmlFor="splitPartsInput"
                  className="block text-xs font-bold text-slate-700 dark:text-white/80"
                >
                  {t('split_parts_label')}
                </label>
                <Textarea
                  id="splitPartsInput"
                  rows={3}
                  value={splitPartsText}
                  onChange={(e) => setSplitPartsText(e.target.value)}
                  placeholder={t('split_parts_placeholder')}
                  className="font-mono text-xs"
                  spellCheck={false}
                />
                {splitPartsText.trim() && !isCustomValid && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">
                    {t('split_invalid_custom', { remaining: remainingQuota })}
                  </p>
                )}
              </div>
            )}

            <Button
              type="submit"
              variant="lime"
              size="lg"
              disabled={
                loading ||
                !onSplit ||
                remainingQuota < 2 ||
                (splitMode === 'equal' ? !isEqualValid : !isCustomValid)
              }
              className="w-full"
            >
              <Scissors className="h-4 w-4" />
              <span>{t('confirm_split')}</span>
            </Button>
          </form>
        ) : (
          <form onSubmit={handleMergeSubmit} className="space-y-4">
            <Alert variant="warning" className="py-2.5 text-xs font-semibold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
              <span>{isG3m ? t('merge_warning') : t('recharge_warning')}</span>
            </Alert>
            <div className="space-y-1.5">
              <label
                htmlFor="sourceCardInput"
                className="block text-sm font-bold text-slate-800 dark:text-white/85"
              >
                {isG3m ? t('merge_source_label') : t('source_card')}
              </label>
              {isG3m ? (
                <div className="space-y-2">
                  <Textarea
                    id="sourceCardInput"
                    rows={4}
                    value={sourceKey}
                    onChange={(e) => setSourceKey(e.target.value)}
                    placeholder={t('merge_source_placeholder')}
                    className="font-mono text-xs"
                    spellCheck={false}
                  />
                  <div className="flex justify-end">
                    <PasteButton
                      size="sm"
                      onPaste={(text) => setSourceKey(text.trim())}
                    />
                  </div>
                </div>
              ) : (
                <GlassFieldInput
                  id="sourceCardInput"
                  size="md"
                  value={sourceKey}
                  onValueChange={setSourceKey}
                  placeholder="PIXEL-RECH-1111-2222"
                  inputClassName="font-mono uppercase"
                  autoComplete="off"
                  spellCheck={false}
                  end={
                    !sourceKey.trim() ? (
                      <PasteButton
                        size="sm"
                        onPaste={(text) => setSourceKey(text.trim().toUpperCase())}
                      />
                    ) : undefined
                  }
                />
              )}
            </div>
            <Button
              type="submit"
              variant="lime"
              size="lg"
              disabled={loading || !sourceKey.trim()}
              className="w-full"
            >
              <Plus className="h-4 w-4" />
              <span>{isG3m ? t('confirm_merge') : t('confirm_recharge')}</span>
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
