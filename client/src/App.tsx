import * as React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GlassStyles } from '@/components/liquid-glass/glass-layer';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { ToastProvider } from '@/components/ui/Toast';
import { Header } from '@/components/layout/Header';
import { ServiceNotice } from '@/components/layout/ServiceNotice';
import { HomePage } from '@/pages/HomePage';
import { api, type ServiceSettings } from '@/lib/api';
import { configureLiquidSweepDefaults } from '@/lib/sweepConfig';

const UsageGuideModal = React.lazy(() =>
  import('@/components/modals/UsageGuideModal').then((m) => ({
    default: m.UsageGuideModal,
  }))
);

const GUIDE_HIDE_KEY = 'pixel_guide_dont_show';

function shouldAutoOpenGuide(): boolean {
  try {
    return localStorage.getItem(GUIDE_HIDE_KEY) !== '1';
  } catch {
    return false;
  }
}

configureLiquidSweepDefaults();

const DEFAULT_SETTINGS: ServiceSettings = {
  service_online: true,
  maintenance_mode: false,
  enable_link_only: false,
  enable_subscribe: true,
  announcement_enabled: false,
  announcement_text: '',
};

const DARK_BACKDROP_STYLE: React.CSSProperties = {
  contain: 'strict',
  transform: 'translateZ(0)',
  backgroundColor: '#070a12',
  backgroundImage: [
    'radial-gradient(60% 50% at 14% 12%, rgba(37, 99, 235, 0.28), transparent 70%)',
    'radial-gradient(50% 45% at 86% 18%, rgba(6, 182, 212, 0.22), transparent 72%)',
    'radial-gradient(55% 55% at 75% 84%, rgba(124, 58, 237, 0.24), transparent 72%)',
    'radial-gradient(45% 45% at 20% 85%, rgba(16, 185, 129, 0.14), transparent 70%)',
    'linear-gradient(to right, rgba(255, 255, 255, 0.028) 1px, transparent 1px)',
    'linear-gradient(to bottom, rgba(255, 255, 255, 0.028) 1px, transparent 1px)',
  ].join(', '),
  backgroundSize: '100% 100%, 100% 100%, 100% 100%, 100% 100%, 84px 84px, 84px 84px',
};

const LIGHT_BACKDROP_STYLE: React.CSSProperties = {
  contain: 'strict',
  transform: 'translateZ(0)',
  backgroundColor: '#f4f7fc',
  backgroundImage: [
    'radial-gradient(58% 48% at 14% 10%, rgba(56, 189, 248, 0.24), transparent 68%)',
    'radial-gradient(52% 46% at 86% 16%, rgba(129, 140, 248, 0.2), transparent 70%)',
    'radial-gradient(54% 52% at 78% 86%, rgba(45, 212, 191, 0.18), transparent 70%)',
    'radial-gradient(48% 46% at 18% 84%, rgba(96, 165, 250, 0.18), transparent 68%)',
    'linear-gradient(to right, rgba(15, 23, 42, 0.035) 1px, transparent 1px)',
    'linear-gradient(to bottom, rgba(15, 23, 42, 0.035) 1px, transparent 1px)',
  ].join(', '),
  backgroundSize: '100% 100%, 100% 100%, 100% 100%, 100% 100%, 84px 84px, 84px 84px',
};

function AmbientBackdrop() {
  const { theme } = useTheme();
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10"
      style={theme === 'dark' ? DARK_BACKDROP_STYLE : LIGHT_BACKDROP_STYLE}
    />
  );
}

function AppShell() {
  const [settings, setSettings] = React.useState<ServiceSettings>(DEFAULT_SETTINGS);
  const [noticeDismissed, setNoticeDismissed] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(() => shouldAutoOpenGuide());
  const [guideMounted, setGuideMounted] = React.useState(() =>
    shouldAutoOpenGuide()
  );
  const [guideRequireConfirm, setGuideRequireConfirm] = React.useState(() =>
    shouldAutoOpenGuide()
  );

  React.useEffect(() => {
    api
      .getSettings()
      .then((res) => {
        setSettings(res);
        if (res.announcement_text) {
          const dismissedText = localStorage.getItem('pho_dismissed_notice_text');
          setNoticeDismissed(dismissedText === res.announcement_text);
        }
      })
      .catch(() => {});
  }, []);

  const handleDismissNotice = () => {
    setNoticeDismissed(true);
    if (settings.announcement_text) {
      localStorage.setItem('pho_dismissed_notice_text', settings.announcement_text);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col text-slate-900 dark:text-white">
      <AmbientBackdrop />
      <Header
        onOpenGuide={() => {
          setGuideRequireConfirm(false);
          setGuideMounted(true);
          setGuideOpen(true);
        }}
      />

      <ServiceNotice
        enabled={settings.announcement_enabled}
        text={settings.announcement_text}
        dismissed={noticeDismissed}
        onDismiss={handleDismissNotice}
      />

      <div className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage settings={settings} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>

      {guideMounted && (
        <React.Suspense fallback={null}>
          <UsageGuideModal
            open={guideOpen}
            onOpenChange={setGuideOpen}
            requireConfirm={guideRequireConfirm}
          />
        </React.Suspense>
      )}
    </div>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <GlassStyles />
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
