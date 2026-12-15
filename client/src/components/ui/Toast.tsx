import * as React from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastEntry {
  id: string;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  pushToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastEntry[]>([]);
  const timersRef = React.useRef<Record<string, number>>({});

  const removeToast = React.useCallback((id: string) => {
    const timer = timersRef.current[id];
    if (timer) {
      window.clearTimeout(timer);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = React.useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const duration = tone === 'error' ? 4200 : 3400;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      timersRef.current[id] = window.setTimeout(() => removeToast(id), duration);
    },
    [removeToast]
  );

  React.useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach((timer) =>
        window.clearTimeout(timer)
      );
      timersRef.current = {};
    };
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      {toasts.length > 0 && (
        <div
          id="toastContainer"
          data-glass-skip=""
          className="pointer-events-none fixed top-4 right-4 z-[70] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
          aria-live="polite"
        >
          {toasts.map((item) => (
            <div
              key={item.id}
              className={cn(
                'liquid-glass-dialog animate-toast-arrive pointer-events-auto flex items-center gap-2.5 rounded-[20px] px-4 py-3 text-sm font-semibold text-slate-900 dark:text-white',
                item.tone === 'success' &&
                  'border-emerald-500/35 dark:border-emerald-400/35',
                item.tone === 'error' &&
                  'border-rose-500/40 dark:border-rose-400/40',
                item.tone === 'info' &&
                  'border-sky-500/35 dark:border-sky-400/35'
              )}
            >
              {item.tone === 'success' && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-300" />
              )}
              {item.tone === 'error' && (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-300" />
              )}
              {item.tone === 'info' && (
                <Info className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-300" />
              )}
              <span className="min-w-0 flex-1 break-words leading-snug">
                {item.message}
              </span>
              <button
                type="button"
                onClick={() => removeToast(item.id)}
                aria-label="Dismiss notification"
                className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-900/[0.07] text-slate-600 transition-colors hover:bg-slate-900/[0.14] hover:text-slate-950 dark:bg-white/10 dark:text-white/75 dark:hover:bg-white/20 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
}
