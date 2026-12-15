import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';

interface ConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  warningText?: string;
  confirmLabel: string;
  cancelLabel: string;
  confirmVariant?: 'destructive' | 'yellow' | 'default';
  closeOnConfirm?: boolean;
  onConfirm: (triggerEl?: Element | null) => Promise<void> | void;
}

export function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  warningText,
  confirmLabel,
  cancelLabel,
  confirmVariant = 'destructive',
  closeOnConfirm = true,
  onConfirm,
}: ConfirmModalProps) {
  const [loading, setLoading] = React.useState(false);

  const handleConfirm = async (triggerEl: Element | null) => {
    setLoading(true);
    try {
      await onConfirm(triggerEl);
      if (closeOnConfirm) {
        onOpenChange(false);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog
      alert
      open={open}
      dismissible={!loading}
      onOpenChange={(next) => !loading && onOpenChange(next)}
    >
      <DialogContent className="max-w-md" hideClose>
        <DialogHeader className="pr-0">
          <DialogTitle className="flex items-center gap-2.5 text-lg sm:text-xl">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/15 text-rose-600 dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <span>{title}</span>
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        {warningText && (
          <Alert
            variant="warning"
            className="text-xs font-semibold leading-relaxed sm:text-sm"
          >
            <span>{warningText}</span>
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-2.5 border-t border-slate-900/10 pt-3.5 dark:border-white/10">
          <Button
            type="button"
            variant="neutral"
            size="default"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={confirmVariant}
            size="default"
            disabled={loading}
            onClick={(e) => void handleConfirm(e.currentTarget)}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
