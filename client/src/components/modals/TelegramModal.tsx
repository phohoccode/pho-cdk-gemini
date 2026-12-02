import * as React from 'react';
import { Bell } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';

interface TelegramModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialChatId?: string;
  onSave: (chatId: string) => Promise<void>;
}

export function TelegramModal({
  open,
  onOpenChange,
  initialChatId = '',
  onSave,
}: TelegramModalProps) {
  const { t } = useLanguage();
  const [chatId, setChatId] = React.useState(initialChatId);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setChatId(initialChatId);
    }
  }, [open, initialChatId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSave(chatId.trim());
      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('telegram_title')}</DialogTitle>
          <DialogDescription>{t('telegram_desc')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="telegramChatIdInput" className="block text-sm font-bold">
              {t('telegram_chat_id')}
            </label>
            <Input
              id="telegramChatIdInput"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="123456789"
              className="font-mono"
              autoComplete="off"
            />
          </div>
          <Button
            type="submit"
            variant="yellow"
            size="lg"
            disabled={loading}
            className="w-full"
          >
            <Bell className="h-4 w-4" />
            <span>{t('telegram_save')}</span>
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
