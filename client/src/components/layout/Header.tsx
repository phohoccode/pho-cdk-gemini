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
    <header className="relative z-40 pt-2.5 pb-1.5 sm:pt-5 sm:pb-2">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-6">
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2.5 text-slate-900 no-underline dark:text-white"
        >
          <img
            src="/favicon.svg"
            alt="Pho CDK Logo"
            className="hidden h-8 w-8 rounded-xl shadow-[0_2px_10px_rgba(14,165,233,0.28)] transition-transform group-hover:-translate-y-0.5 sm:block sm:h-9 sm:w-9"
          />
          <span className="text-base font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
            Pho CDK
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          {installPrompt && (
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleInstallClick}
              aria-label={t('install_app')}
              title={t('install_app')}
            >
              <Download className="h-4 w-4" />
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
          >
            {theme === 'dark' ? (
              <Sun className="h-[18px] w-[18px] text-amber-300" />
            ) : (
              <Moon className="h-[18px] w-[18px] text-indigo-600" />
            )}
          </Button>

          <Button
            type="button"
            variant="neutral"
            size="sm"
            onClick={toggleLanguage}
            title="Switch Language"
          >
            <Globe className="h-4 w-4" />
            <span className="font-mono uppercase">{lang}</span>
          </Button>

          <Button
            type="button"
            variant="neutral"
            size="sm"
            onClick={onOpenGuide}
            aria-label={t('guide')}
            title={t('guide')}
          >
            <Info className="h-4 w-4" />
            <span className="hidden sm:inline">{t('guide')}</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
