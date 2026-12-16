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
 * Compact CSS Liquid Glass icon button that reads plain text from the clipboard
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
        'liquid-glass-pill inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-700 transition-[transform,background-color,color] duration-150 hover:text-slate-950 active:scale-[0.93] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] disabled:cursor-not-allowed disabled:opacity-45 dark:text-white/85 dark:hover:text-white',
        size === 'sm' ? 'h-9 w-9' : 'h-10 w-10',
        className
      )}
    >
      <ClipboardPaste className={size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
    </button>
  );
}
