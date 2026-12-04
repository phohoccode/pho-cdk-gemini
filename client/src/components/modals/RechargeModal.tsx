import * as React from 'react';
import { Plus, AlertTriangle, Copy, CheckCircle2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Alert } from '@/components/ui/Alert';
import { Input, Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { PasteButton } from '@/components/ui/PasteButton';
import { useToast } from '@/components/ui/Toast';
import { useLanguage } from '@/contexts/LanguageContext';
import type { CdkProvider } from '@/lib/api';

interface RechargeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  provider?: CdkProvider;
  onRecharge: (sourceCardKey: string) => Promise<{ newCardKey?: string } | void>;
}

export function RechargeModal({
  open,
  onOpenChange,
  provider = 'legacy',
  onRecharge,
}: RechargeModalProps) {
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [sourceKey, setSourceKey] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [mergedNewKey, setMergedNewKey] = React.useState('');

  const isG3m = provider === 'g3m';

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setMergedNewKey('');
      setSourceKey('');
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceKey.trim()) return;
    setLoading(true);
    try {
      const result = await onRecharge(sourceKey.trim());
      setSourceKey('');
      if (result && result.newCardKey) {
        setMergedNewKey(result.newCardKey);
      } else {
        onOpenChange(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopyNewKey = async () => {
    if (!mergedNewKey) return;
    await navigator.clipboard.writeText(mergedNewKey);
    pushToast(t('copied'), 'success');
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mergedNewKey ? (
              t('merge_success_title')
            ) : isG3m ? (
              <>
                {t('merge_title_1')}{' '}
                <span className="rounded border border-black bg-nb-yellow px-1.5 py-0.5">
                  {t('merge_title_2')}
                </span>
              </>
            ) : (
              <>
                {t('recharge_title_1')}{' '}
                <span className="rounded border border-black bg-nb-yellow px-1.5 py-0.5">
                  {t('recharge_title_2')}
                </span>
              </>
            )}
          </DialogTitle>
          <DialogDescription>
            {mergedNewKey
              ? t('merge_new_key_note')
              : isG3m
              ? t('merge_desc')
              : t('recharge_desc')}
          </DialogDescription>
        </DialogHeader>

        {mergedNewKey ? (
          <div className="space-y-4">
            <Alert variant="success" className="py-2.5 text-xs font-bold">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{t('merge_new_key_label')}</span>
            </Alert>
            <div className="flex items-center gap-2 rounded-[5px] border-2 border-black bg-nb-yellow/40 p-3">
              <code className="min-w-0 flex-1 break-all font-mono text-sm font-bold select-all">
                {mergedNewKey}
              </code>
              <Button
                type="button"
                variant="lime"
                size="sm"
                onClick={handleCopyNewKey}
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
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Alert variant="warning" className="py-2.5 text-xs font-bold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{isG3m ? t('merge_warning') : t('recharge_warning')}</span>
            </Alert>
            <div className="space-y-1.5">
              <label htmlFor="sourceCardInput" className="block text-sm font-bold">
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
                <div className="relative">
                  <Input
                    id="sourceCardInput"
                    value={sourceKey}
                    onChange={(e) => setSourceKey(e.target.value)}
                    placeholder="PIXEL-RECH-1111-2222"
                    className="pr-11 font-mono uppercase"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <div className="pointer-events-none absolute inset-y-0 right-1.5 flex items-center">
                    <PasteButton
                      size="sm"
                      onPaste={(text) => setSourceKey(text.trim().toUpperCase())}
                      className="pointer-events-auto"
                    />
                  </div>
                </div>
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
