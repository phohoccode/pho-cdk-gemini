import * as React from 'react';
import { runThemeSweep } from '@/lib/sweepConfig';

export type ThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'pho_theme';

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode, triggerEl?: Element | null) => void;
  toggleTheme: (triggerEl?: Element | null) => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#070a12' : '#f4f7fc');
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<ThemeMode>(readInitialTheme);

  React.useLayoutEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const setTheme = React.useCallback(
    (next: ThemeMode, triggerEl?: Element | null) => {
      if (next === theme) return;
      runThemeSweep({
        control: triggerEl,
        change: () => {
          applyThemeToDocument(next);
          setThemeState(next);
        },
      });
    },
    [theme]
  );

  const toggleTheme = React.useCallback(
    (triggerEl?: Element | null) => {
      const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
      setTheme(next, triggerEl);
    },
    [setTheme, theme]
  );

  const value = React.useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
