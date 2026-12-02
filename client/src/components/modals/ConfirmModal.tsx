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
  onConfirm: () => Promise<void> | void;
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
  onConfirm,
}: ConfirmModalProps) {
  const [loading, setLoading] = React.useState(false);

  const handleConfirm = async () => {
    setLoading(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !loading && onOpenChange(next)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] border-2 border-black bg-nb-red shadow-[2px_2px_0px_0px_#000]">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <span>{title}</span>
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        {warningText && (
          <Alert variant="warning" className="text-xs font-bold leading-relaxed sm:text-sm">
            <span>{warningText}</span>
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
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
            onClick={handleConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
