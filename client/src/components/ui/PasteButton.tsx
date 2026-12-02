import * as React from 'react';
import { ClipboardPaste } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

interface PasteButtonProps {
  onPaste: (text: string) => void;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Compact Neubrutalist icon button that reads plain text from the clipboard
 * and passes it to the parent input handler with localized toast feedback.
 */
export function PasteButton({
  onPaste,
  size = 'md',
  className,
}: PasteButtonProps) {
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [reading, setReading] = React.useState(false);

  const handlePaste = async () => {
    if (reading) return;
    if (!navigator.clipboard?.readText) {
      pushToast(t('clipboard_denied'), 'error');
      return;
    }

    setReading(true);
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        pushToast(t('clipboard_empty'), 'info');
        return;
      }
      onPaste(text);
      pushToast(t('clipboard_pasted'), 'success');
    } catch {
      pushToast(t('clipboard_denied'), 'error');
    } finally {
      setReading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handlePaste}
      disabled={reading}
      aria-label={t('paste_action')}
      title={t('paste_action')}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[4px] border-2 border-black bg-nb-yellow text-black shadow-[2px_2px_0px_0px_#000] transition-colors hover:bg-nb-lime active:translate-x-[1px] active:translate-y-[1px] active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
        size === 'sm' ? 'h-7 w-7' : 'h-8 w-8',
        className
      )}
    >
      <ClipboardPaste className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
    </button>
  );
}
