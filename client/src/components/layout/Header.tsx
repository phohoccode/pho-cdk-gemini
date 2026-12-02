import { Link } from 'react-router-dom';
import { Globe, Info, Zap } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/contexts/LanguageContext';

interface HeaderProps {
  onOpenGuide: () => void;
}

export function Header({ onOpenGuide }: HeaderProps) {
  const { lang, toggleLanguage, t } = useLanguage();

  return (
    <header className="sticky top-0 z-40 border-b-2 border-black bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2 text-black no-underline"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-[6px] border-2 border-black bg-nb-coral shadow-[2px_2px_0px_0px_#000] transition-transform group-hover:-translate-y-0.5 sm:h-9 sm:w-9">
            <Zap className="h-4 w-4 fill-black sm:h-5 sm:w-5" />
          </span>
          <span className="text-base font-bold tracking-tight sm:text-xl">
            Pho CDK
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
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
