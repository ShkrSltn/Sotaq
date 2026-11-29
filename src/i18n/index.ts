import { useSyncExternalStore } from 'react';

import { en } from '@/i18n/en';
import { tr } from '@/i18n/tr';
import {
  deviceLocale,
  hasExplicitLocaleChoice,
  isAppLocale,
  readNativeLocale,
  readStoredLocale,
  writeStoredLocale,
  type AppLocale,
} from '@/i18n/locale';
import { setApiLocale } from '@/services/api-locale';

const catalogs: Record<Exclude<AppLocale, 'ru'>, Record<string, string>> = { en, tr };

let current: AppLocale = readStoredLocale() ?? deviceLocale();
let explicitChoice = hasExplicitLocaleChoice();
setApiLocale(current);

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function getLocale(): AppLocale {
  return current;
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function translate(
  locale: AppLocale,
  source: string,
  params?: Record<string, string | number>,
): string {
  const catalog = locale === 'ru' ? null : catalogs[locale];
  let text = catalog?.[source] ?? source;
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      text = text.replaceAll(`{${key}}`, String(value));
    }
  }
  return text;
}

export function t(source: string, params?: Record<string, string | number>): string {
  return translate(current, source, params);
}

export function setLocale(locale: AppLocale, explicit = true): void {
  current = locale;
  if (explicit) {
    explicitChoice = true;
  }
  writeStoredLocale(locale, explicit);
  setApiLocale(locale);
  emit();
}

export async function hydrateLocale(): Promise<void> {
  const stored = await readNativeLocale();
  explicitChoice = stored.explicit;
  if (stored.locale && stored.locale !== current) {
    current = stored.locale;
    setApiLocale(current);
    emit();
  }
}

export function useLocale(): AppLocale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale);
}

export function useT(): (source: string, params?: Record<string, string | number>) => string {
  const locale = useLocale();
  return (source, params) => translate(locale, source, params);
}

export function reconcileAccountLocale(accountLocale: string | null | undefined): AppLocale {
  const normalized = isAppLocale(accountLocale) ? accountLocale : 'ru';
  if (explicitChoice) {
    return current;
  }
  if (current !== normalized) {
    setLocale(normalized, false);
  }
  return getLocale();
}

export function shouldPushLocaleToAccount(): boolean {
  return explicitChoice;
}
