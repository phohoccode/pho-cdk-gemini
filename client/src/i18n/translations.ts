import { vi } from './vi.ts';
import { en } from './en.ts';

export type Language = 'vi' | 'en';

export const translations = {
  vi,
  en,
} as const;

export type TranslationKey = keyof typeof vi;
