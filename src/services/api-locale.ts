let apiLocale = 'ru';

export function setApiLocale(locale: string): void {
  apiLocale = locale;
}

export function getApiLocale(): string {
  return apiLocale;
}
