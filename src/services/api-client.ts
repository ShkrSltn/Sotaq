import { Platform } from 'react-native';

import { t } from '@/i18n';
import { getApiLocale } from '@/services/api-locale';
import { tokenStorage } from '@/services/token-storage';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function resolveApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    const { hostname, origin } = window.location;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return origin;
    }
  }
  return 'http://localhost:4000';
}

export const API_BASE_URL = resolveApiBaseUrl();

/** `invalid`: the server rejected the session. `unavailable`: temporary failure, keep the tokens. */
type RefreshResult = 'refreshed' | 'invalid' | 'unavailable';

let refreshInFlight: Promise<RefreshResult> | null = null;
let unauthorizedListener: (() => void) | null = null;

export function setApiUnauthorizedListener(listener: (() => void) | null) {
  unauthorizedListener = listener;
}

/** Runs `task` exclusively across browser tabs, which share one refresh token. */
function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request('sotaq-token-refresh', task) as Promise<T>;
  }
  return task();
}

async function refreshTokens(rejectedAccessToken: string | null): Promise<RefreshResult> {
  const refreshToken = await tokenStorage.getRefreshToken();
  if (!refreshToken) {
    return 'invalid';
  }

  // Another tab (or an earlier request) already refreshed while we were waiting
  const storedAccessToken = await tokenStorage.getAccessToken();
  if (storedAccessToken && storedAccessToken !== rejectedAccessToken) {
    return 'refreshed';
  }

  const res = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });

  if (res.status === 400 || res.status === 401) {
    // Without Web Locks another tab may have rotated the token during our request
    const currentRefreshToken = await tokenStorage.getRefreshToken();
    if (currentRefreshToken && currentRefreshToken !== refreshToken) {
      return 'refreshed';
    }
    await tokenStorage.clearTokens();
    return 'invalid';
  }
  if (!res.ok) {
    return 'unavailable';
  }

  const data = (await res.json()) as { accessToken: string; refreshToken: string };
  await tokenStorage.setTokens(data.accessToken, data.refreshToken);
  return 'refreshed';
}

function performSilentRefresh(rejectedAccessToken: string | null): Promise<RefreshResult> {
  if (!refreshInFlight) {
    refreshInFlight = withRefreshLock(() => refreshTokens(rejectedAccessToken))
      .catch((): RefreshResult => 'unavailable')
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  skipAuth?: boolean;
};

async function request<T>(path: string, options: RequestOptions = {}, retried = false): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': getApiLocale(),
  };

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let accessToken: string | null = null;
  if (!options.skipAuth) {
    accessToken = await tokenStorage.getAccessToken();
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v1${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(t('Нет соединения с сервером. Проверьте интернет или адрес API.'), 0);
  }

  if (response.status === 401 && !options.skipAuth && !retried) {
    const result = await performSilentRefresh(accessToken);
    if (result === 'refreshed') {
      return request<T>(path, options, true);
    }
    if (result === 'unavailable') {
      throw new ApiError(t('Нет соединения с сервером. Проверьте интернет или адрес API.'), 0);
    }
    unauthorizedListener?.();
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errMsg =
      parsed && typeof parsed === 'object' && 'error' in parsed && typeof parsed.error === 'string'
        ? parsed.error
        : t('Ошибка сервера ({status})', { status: response.status });
    throw new ApiError(errMsg, response.status);
  }

  return parsed as T;
}

export const apiClient = {
  get: <T>(path: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'GET' }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'PATCH', body }),
  delete: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...opts, method: 'DELETE', body }),
};
