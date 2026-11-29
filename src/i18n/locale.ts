import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const APP_LOCALES = ['ru', 'en', 'tr'] as const;
export type AppLocale = (typeof APP_LOCALES)[number];

export const LOCALE_LABELS: Record<AppLocale, string> = {
  ru: 'Русский',
  en: 'English',
  tr: 'Türkçe',
};

const STORAGE_KEY = 'sotaq_locale';
const CHOSEN_KEY = 'sotaq_locale_chosen';

export function isAppLocale(value: string | null | undefined): value is AppLocale {
  return value === 'ru' || value === 'en' || value === 'tr';
}

function readRaw(key: string): string | null {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return null;
}

function writeRaw(key: string, value: string): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage errors
    }
  }
}

export function readStoredLocale(): AppLocale | null {
  return isAppLocale(readRaw(STORAGE_KEY)) ? (readRaw(STORAGE_KEY) as AppLocale) : null;
}

export function hasExplicitLocaleChoice(): boolean {
  return readRaw(CHOSEN_KEY) === '1';
}

export function writeStoredLocale(locale: AppLocale, explicit: boolean): void {
  writeRaw(STORAGE_KEY, locale);
  if (explicit) {
    writeRaw(CHOSEN_KEY, '1');
  }
  if (Platform.OS !== 'web') {
    void SecureStore.setItemAsync(STORAGE_KEY, locale).catch(() => {});
    if (explicit) {
      void SecureStore.setItemAsync(CHOSEN_KEY, '1').catch(() => {});
    }
  }
}

export async function readNativeLocale(): Promise<{ locale: AppLocale | null; explicit: boolean }> {
  if (Platform.OS === 'web') {
    return { locale: readStoredLocale(), explicit: hasExplicitLocaleChoice() };
  }
  try {
    const [locale, chosen] = await Promise.all([
      SecureStore.getItemAsync(STORAGE_KEY),
      SecureStore.getItemAsync(CHOSEN_KEY),
    ]);
    return { locale: isAppLocale(locale) ? locale : null, explicit: chosen === '1' };
  } catch {
    return { locale: null, explicit: false };
  }
}

export function deviceLocale(): AppLocale {
  let tag = '';
  if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
    tag = navigator.language ?? '';
  }
  const code = tag.toLowerCase().slice(0, 2);
  if (code === 'en' || code === 'tr' || code === 'ru') {
    return code;
  }
  return 'ru';
}
