import * as React from 'react';
import { Plus, Layers, AlertCircle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { PasteButton } from '@/components/ui/PasteButton';
import { useLanguage } from '@/contexts/LanguageContext';
import { parseCardKeysInput } from '@/lib/taskUtils';
import type { AddCardsResult } from '@/hooks/useCardSession';

interface AddCardsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddCards: (rawInput: string) => Promise<AddCardsResult>;
}

export function AddCardsModal({
  open,
  onOpenChange,
  onAddCards,
}: AddCardsModalProps) {
  const { t } = useLanguage();
  const [text, setText] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [failedKeys, setFailedKeys] = React.useState<
    Array<{ key: string; error: string }>
  >([]);

  const parsedKeys = React.useMemo(() => parseCardKeysInput(text), [text]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !loading) {
      setText('');
      setFailedKeys([]);
    }
    onOpenChange(nextOpen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedKeys.length === 0 || loading) return;
    setLoading(true);
    setFailedKeys([]);
    try {
      const result = await onAddCards(text);
      if (result.failedKeys.length > 0) {
        setFailedKeys(result.failedKeys);
        setText(result.failedKeys.map((item) => item.key).join('\n'));
      } else if (result.added > 0 || result.skipped > 0) {
        setText('');
        onOpenChange(false);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-sky-600 dark:text-sky-300" />
            <span>{t('add_cards_title')}</span>
          </DialogTitle>
          <DialogDescription>{t('add_cards_desc')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Textarea
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('add_cards_placeholder')}
              className="font-mono text-xs"
              spellCheck={false}
              autoFocus
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="neutral" className="font-mono text-[11px]">
                {t('multi_cards_detected', { count: parsedKeys.length })}
              </Badge>
              <div className="flex items-center gap-2.5">
                <PasteButton
                  size="md"
                  onPaste={(pasted) =>
                    setText((prev) =>
                      prev.trim()
                        ? `${prev.trim()}\n${pasted.trim()}`
                        : pasted.trim()
                    )
                  }
                />
                <Button
                  type="submit"
                  variant="lime"
                  size="default"
                  disabled={loading || parsedKeys.length === 0}
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    {loading ? t('adding_cards') : t('add_cards_submit')}
                  </span>
                </Button>
              </div>
            </div>
          </div>

          {failedKeys.length > 0 && (
            <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-2xl border border-rose-500/25 bg-rose-500/8 p-3 text-xs dark:border-rose-400/25 dark:bg-rose-500/10">
              {failedKeys.map((item) => (
                <div
                  key={item.key}
                  className="flex items-start gap-2 text-rose-800 dark:text-rose-200"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-300" />
                  <div className="min-w-0">
                    <code className="font-mono font-bold">{item.key}</code>
                    <span className="mx-1.5 opacity-60">·</span>
                    <span>{item.error}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
