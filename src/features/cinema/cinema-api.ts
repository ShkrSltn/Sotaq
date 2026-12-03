import { Platform } from 'react-native';

import type {
  CinemaJoinResult,
  CinemaRoomPreview,
  CinemaRoomSummary,
} from '@/features/cinema/types';
import { t } from '@/i18n';
import { API_BASE_URL, ApiError, apiClient } from '@/services/api-client';
import { getApiLocale } from '@/services/api-locale';
import { tokenStorage } from '@/services/token-storage';

const GUEST_STORAGE_KEY = 'sotaq_cinema_guest_v1';
const ACTIVE_SESSION_STORAGE_KEY = 'sotaq_cinema_active_room_v1';

export type StoredGuestProfile = {
  participantId: string;
  displayName: string;
};

export function readStoredGuestProfile(): StoredGuestProfile {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return { participantId: `guest_${Date.now()}`, displayName: '' };
  }
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredGuestProfile>;
      if (parsed.participantId && typeof parsed.displayName === 'string') {
        return {
          participantId: parsed.participantId,
          displayName: parsed.displayName,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  const generatedId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `guest_${crypto.randomUUID()}`
      : `guest_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const initial: StoredGuestProfile = { participantId: generatedId, displayName: '' };
  saveStoredGuestProfile(initial);
  return initial;
}

export function saveStoredGuestProfile(profile: StoredGuestProfile): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export type ActiveCinemaBannerState = {
  code: string;
  inviteKey: string;
  title: string;
};

export function saveActiveCinemaBanner(banner: ActiveCinemaBannerState | null): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    if (!banner) {
      window.localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(banner));
    }
  } catch {
    // Ignore storage errors
  }
}

export function readActiveCinemaBanner(): ActiveCinemaBannerState | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveCinemaBannerState>;
    if (parsed.code && typeof parsed.title === 'string') {
      return {
        code: parsed.code,
        inviteKey: parsed.inviteKey ?? '',
        title: parsed.title,
      };
    }
  } catch {
    // Ignore
  }
  return null;
}

export function buildCinemaInviteUrl(code: string, inviteKey: string): string {
  const origin =
    Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : API_BASE_URL;
  const keyParam = inviteKey ? `?k=${encodeURIComponent(inviteKey)}` : '';
  return `${origin}/watch/${encodeURIComponent(code.toUpperCase())}${keyParam}`;
}

export function buildCinemaWsUrl(cinemaToken: string): string {
  const wsBase = API_BASE_URL.replace(/^http/i, 'ws');
  return `${wsBase}/api/v1/cinema/ws?token=${encodeURIComponent(cinemaToken)}`;
}

// ============================================================================
// AUTHENTICATED LOBBY CALLS
// ============================================================================

export async function listMyCinemaRooms(): Promise<CinemaRoomSummary[]> {
  const res = await apiClient.get<{ rooms: CinemaRoomSummary[] }>('/cinema/rooms');
  return res.rooms;
}

export async function createCinemaRoom(input: {
  title?: string;
  allowGuestControl?: boolean;
}): Promise<CinemaRoomSummary> {
  const res = await apiClient.post<{ room: CinemaRoomSummary }>('/cinema/rooms', input);
  return res.room;
}

export async function updateCinemaRoom(
  code: string,
  patch: { title?: string; allowGuestControl?: boolean; regenerateInvite?: boolean },
): Promise<CinemaRoomSummary> {
  const res = await apiClient.patch<{ room: CinemaRoomSummary }>(
    `/cinema/rooms/${encodeURIComponent(code)}`,
    patch,
  );
  return res.room;
}

export async function deleteCinemaRoom(code: string): Promise<void> {
  await apiClient.delete(`/cinema/rooms/${encodeURIComponent(code)}`);
}

// ============================================================================
// UNIVERSAL GUEST + MEMBER CALLS (never trigger global 401 logout)
// ============================================================================

async function universalCinemaFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    'Accept-Language': getApiLocale(),
    ...(init.headers as Record<string, string> | undefined),
  };

  if (init.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const accessToken = await tokenStorage.getAccessToken();
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const response = await fetch(`${API_BASE_URL}/api/v1${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    let message = t('Ошибка подключения к кинозалу');
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody?.error) message = errBody.error;
    } catch {
      // Ignore parse errors
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export async function fetchCinemaRoomPreview(
  code: string,
  inviteKey?: string,
): Promise<CinemaRoomPreview> {
  const qs = inviteKey ? `?key=${encodeURIComponent(inviteKey)}` : '';
  const res = await universalCinemaFetch<{ room: CinemaRoomPreview }>(
    `/cinema/rooms/${encodeURIComponent(code.toUpperCase())}/info${qs}`,
  );
  return res.room;
}

export async function joinCinemaRoom(input: {
  code: string;
  inviteKey?: string;
  displayName?: string;
  participantId?: string;
}): Promise<CinemaJoinResult> {
  return universalCinemaFetch<CinemaJoinResult>(
    `/cinema/rooms/${encodeURIComponent(input.code.toUpperCase())}/join`,
    {
      method: 'POST',
      body: JSON.stringify({
        inviteKey: input.inviteKey,
        displayName: input.displayName,
        participantId: input.participantId,
      }),
    },
  );
}
