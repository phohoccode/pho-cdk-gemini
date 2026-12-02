import * as React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { ToastProvider } from '@/components/ui/Toast';
import { Header } from '@/components/layout/Header';
import { ServiceNotice } from '@/components/layout/ServiceNotice';
import {
  UsageGuideModal,
  shouldAutoOpenGuide,
} from '@/components/modals/UsageGuideModal';
import { HomePage } from '@/pages/HomePage';
import { api, type ServiceSettings } from '@/lib/api';

const DEFAULT_SETTINGS: ServiceSettings = {
  service_online: true,
  maintenance_mode: false,
  enable_link_only: false,
  enable_subscribe: true,
  announcement_enabled: false,
  announcement_text: '',
};

function AppShell() {
  const [settings, setSettings] = React.useState<ServiceSettings>(DEFAULT_SETTINGS);
  const [noticeDismissed, setNoticeDismissed] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(() => shouldAutoOpenGuide());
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
    <div className="flex min-h-screen flex-col">
      <Header
        onOpenGuide={() => {
          setGuideRequireConfirm(false);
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

      <UsageGuideModal
        open={guideOpen}
        onOpenChange={setGuideOpen}
        requireConfirm={guideRequireConfirm}
      />
    </div>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </ToastProvider>
    </LanguageProvider>
  );
}

export default App;
