import * as React from 'react';
import { Plus, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Alert } from '@/components/ui/Alert';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { PasteButton } from '@/components/ui/PasteButton';
import { useLanguage } from '@/contexts/LanguageContext';

interface RechargeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecharge: (sourceCardKey: string) => Promise<void>;
}

export function RechargeModal({
  open,
  onOpenChange,
  onRecharge,
}: RechargeModalProps) {
  const { t } = useLanguage();
  const [sourceKey, setSourceKey] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceKey.trim()) return;
    setLoading(true);
    try {
      await onRecharge(sourceKey.trim());
      setSourceKey('');
      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t('recharge_title_1')}{' '}
            <span className="rounded bg-nb-yellow px-1.5 py-0.5 border border-black">
              {t('recharge_title_2')}
            </span>
          </DialogTitle>
          <DialogDescription>{t('recharge_desc')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Alert variant="warning" className="py-2.5 text-xs font-bold">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t('recharge_warning')}</span>
          </Alert>
          <div className="space-y-1.5">
            <label htmlFor="sourceCardInput" className="block text-sm font-bold">
              {t('source_card')}
            </label>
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
          </div>
          <Button
            type="submit"
            variant="lime"
            size="lg"
            disabled={loading || !sourceKey.trim()}
            className="w-full"
          >
            <Plus className="h-4 w-4" />
            <span>{t('confirm_recharge')}</span>
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
