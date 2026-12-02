import * as React from 'react';
import { Link } from 'react-router-dom';
import { Download, Globe, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface HeaderProps {
  onOpenGuide: () => void;
}

export function Header({ onOpenGuide }: HeaderProps) {
  const { lang, toggleLanguage, t } = useLanguage();
  const [installPrompt, setInstallPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);

  React.useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b-2 border-black bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2 text-black no-underline"
        >
          <img
            src="/favicon.svg"
            alt="Pho CDK Logo"
            className="h-8 w-8 transition-transform group-hover:-translate-y-0.5 sm:h-9 sm:w-9"
          />
          <span className="text-base font-bold tracking-tight sm:text-xl">
            Pho CDK
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {installPrompt && (
            <Button
              type="button"
              variant="yellow"
              size="sm"
              onClick={handleInstallClick}
              aria-label={t('install_app')}
              title={t('install_app')}
              className="h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
            >
              <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">{t('install_app')}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="neutral"
            size="sm"
            onClick={toggleLanguage}
            className="h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
            title="Switch Language"
          >
            <Globe className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="font-mono uppercase">{lang}</span>
          </Button>

          <Button
            type="button"
            variant="neutral"
            size="sm"
            onClick={onOpenGuide}
            aria-label={t('guide')}
            title={t('guide')}
            className="h-8 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
          >
            <Info className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">{t('guide')}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
