import * as React from 'react';
import { Link } from 'react-router-dom';
import { Download, Globe, Info, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTheme } from '@/contexts/ThemeContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface HeaderProps {
  onOpenGuide: () => void;
}

export function Header({ onOpenGuide }: HeaderProps) {
  const { lang, toggleLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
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

  const themeLabel =
    theme === 'dark' ? t('switch_to_light') : t('switch_to_dark');

  return (
    <header className="sticky top-0 z-40 px-3 pt-2.5 sm:px-6 sm:pt-3">
      <div className="liquid-glass-header mx-auto flex max-w-7xl items-center justify-between gap-2 rounded-2xl px-3.5 py-2 sm:px-5 sm:py-2.5">
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2.5 text-slate-900 no-underline dark:text-white"
        >
          <img
            src="/favicon.svg"
            alt="Pho CDK Logo"
            className="h-8 w-8 rounded-xl shadow-[0_2px_10px_rgba(14,165,233,0.28)] transition-transform group-hover:-translate-y-0.5 sm:h-9 sm:w-9"
          />
          <span className="text-base font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
            Pho CDK
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {installPrompt && (
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleInstallClick}
              aria-label={t('install_app')}
              title={t('install_app')}
              className="!h-8 !px-2.5 text-xs sm:!h-9 sm:!px-3.5 sm:text-sm"
            >
              <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">{t('install_app')}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="neutral"
            size="icon"
            onClick={(e) => toggleTheme(e.currentTarget)}
            aria-label={themeLabel}
            title={themeLabel}
            className="!h-8 !w-8 sm:!h-9 sm:!w-9"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-300" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </Button>

          <Button
            type="button"
            variant="neutral"
            size="sm"
            onClick={toggleLanguage}
            className="!h-8 !px-2.5 text-xs sm:!h-9 sm:!px-3.5 sm:text-sm"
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
            className="!h-8 !px-2.5 text-xs sm:!h-9 sm:!px-3.5 sm:text-sm"
          >
            <Info className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">{t('guide')}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
