import type { DbHandle } from '@/db/client';
import {
  CONTROLLABLE_FEATURE_KEYS,
  type ControllableFeatureKey,
  type FeatureAccessMap,
  type LoginLogRecord,
  type ModuleDataCounts,
  type RoleFeatureMatrix,
  type UserFeatureOverridesMap,
  type UserFeatureOverrideState,
  type UserPagePrefsMap,
  type UserRecord,
  type UserRole,
} from '@/features/auth/types';
import type { AppLocale } from '@/i18n/locale';
import { apiClient } from '@/services/api-client';
import { tokenStorage } from '@/services/token-storage';
import { t } from '@/i18n';

export function validateUsername(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < 3 || trimmed.length > 32) {
    return t('Логин должен быть от 3 до 32 символов.');
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed)) {
    return t('Логин может содержать только латиницу, цифры и символы _ . -');
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) {
    return t('Пароль должен быть не короче 8 символов.');
  }
  return null;
}

export type RegistrationMode = 'open' | 'invite' | 'closed';

export async function getAuthConfig(): Promise<{ registrationMode: RegistrationMode }> {
  try {
    return await apiClient.get<{ registrationMode: RegistrationMode }>('/auth/config', {
      skipAuth: true,
    });
  } catch {
    return { registrationMode: 'closed' };
  }
}

export async function registerUser(
  _db: DbHandle,
  input: {
    username: string;
    displayName: string;
    password: string;
    inviteCode?: string;
    locale?: AppLocale;
  },
): Promise<UserRecord> {
  const res = await apiClient.post<{
    user: UserRecord;
    accessToken: string;
    refreshToken: string;
  }>('/auth/register', input, { skipAuth: true });
  await tokenStorage.setTokens(res.accessToken, res.refreshToken);
  return res.user;
}

export async function authenticateUser(
  _db: DbHandle,
  username: string,
  password: string,
): Promise<UserRecord> {
  const res = await apiClient.post<{
    user: UserRecord;
    accessToken: string;
    refreshToken: string;
  }>('/auth/login', { username, password }, { skipAuth: true });
  await tokenStorage.setTokens(res.accessToken, res.refreshToken);
  return res.user;
}

export async function updateMyLocale(locale: AppLocale): Promise<UserRecord> {
  const res = await apiClient.patch<{ user: UserRecord }>('/auth/locale', { locale });
  return res.user;
}

export async function changeMyPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await apiClient.post('/auth/change-password', { currentPassword, newPassword });
}

export async function logoutAllSessions(): Promise<void> {
  try {
    await apiClient.post('/auth/logout-all');
  } finally {
    await tokenStorage.clearTokens();
  }
}

export async function getCurrentSessionUser(_db?: DbHandle): Promise<UserRecord | null> {
  const accessToken = await tokenStorage.getAccessToken();
  const refreshToken = await tokenStorage.getRefreshToken();
  if (!accessToken && !refreshToken) {
    return null;
  }
  try {
    const res = await apiClient.get<{ user: UserRecord }>('/auth/me');
    return res.user;
  } catch {
    return null;
  }
}

export async function logoutCurrentSession(_db?: DbHandle): Promise<void> {
  const refreshToken = await tokenStorage.getRefreshToken();
  try {
    await apiClient.post('/auth/logout', { refreshToken: refreshToken ?? undefined }, { skipAuth: true });
  } catch {
    // Always clear local tokens even if server is unreachable
  } finally {
    await tokenStorage.clearTokens();
  }
}

export async function getRoleFeatureMatrix(_db?: DbHandle): Promise<RoleFeatureMatrix> {
  const res = await apiClient.get<{ matrix: RoleFeatureMatrix }>('/admin/role-features');
  return res.matrix;
}

export async function setRoleFeatureEnabled(
  _db: DbHandle,
  role: UserRole,
  featureKey: ControllableFeatureKey,
  enabled: boolean,
): Promise<void> {
  await apiClient.put('/admin/role-features', { role, featureKey, enabled });
}

export async function getUserFeatureOverrides(
  _db: DbHandle,
  userId: string,
): Promise<UserFeatureOverridesMap> {
  const res = await apiClient.get<{ overrides: UserFeatureOverridesMap }>(
    `/admin/users/${encodeURIComponent(userId)}/overrides`,
  );
  return res.overrides;
}

export async function setUserFeatureOverride(
  _db: DbHandle,
  userId: string,
  featureKey: ControllableFeatureKey,
  value: UserFeatureOverrideState | boolean | null,
): Promise<void> {
  const state: UserFeatureOverrideState =
    value === null
      ? 'inherit'
      : value === true
        ? 'allow'
        : value === false
          ? 'deny'
          : value;
  await apiClient.put(`/admin/users/${encodeURIComponent(userId)}/overrides`, {
    featureKey,
    state,
  });
}

export async function computeEffectiveFeatures(
  _db: DbHandle,
  _user: UserRecord,
): Promise<FeatureAccessMap> {
  const res = await apiClient.get<{ allowedFeatures: FeatureAccessMap }>('/auth/me');
  return res.allowedFeatures;
}

export async function listUsers(_db?: DbHandle): Promise<UserRecord[]> {
  const res = await apiClient.get<{ users: UserRecord[] }>('/admin/users');
  return res.users;
}

export async function listLoginLogs(_db?: DbHandle, limit = 100): Promise<LoginLogRecord[]> {
  const res = await apiClient.get<{ logs: LoginLogRecord[] }>(`/admin/login-logs?limit=${limit}`);
  return res.logs;
}

export async function createUserByAdmin(
  _db: DbHandle,
  input: { username: string; displayName: string; password: string; role: UserRole },
): Promise<UserRecord> {
  const res = await apiClient.post<{ user: UserRecord }>('/admin/users', input);
  return res.user;
}

export async function updateUserByAdmin(
  _db: DbHandle,
  userId: string,
  patch: { displayName?: string; role?: UserRole; isActive?: boolean; newPassword?: string },
): Promise<UserRecord> {
  const res = await apiClient.patch<{ user: UserRecord }>(
    `/admin/users/${encodeURIComponent(userId)}`,
    patch,
  );
  return res.user;
}

export async function deleteUserByAdmin(
  _db: DbHandle,
  userId: string,
  _actorUserId?: string,
): Promise<void> {
  await apiClient.delete(`/admin/users/${encodeURIComponent(userId)}`);
}

export function buildDefaultUserPagePrefs(): UserPagePrefsMap {
  const result = {} as UserPagePrefsMap;
  CONTROLLABLE_FEATURE_KEYS.forEach((key, index) => {
    result[key] = { enabled: true, position: index };
  });
  return result;
}

export async function getUserPagePrefs(
  _db: DbHandle,
  _userId: string,
): Promise<UserPagePrefsMap> {
  const res = await apiClient.get<{ pagePrefs: UserPagePrefsMap }>('/auth/page-prefs');
  return res.pagePrefs;
}

export async function saveUserPagePrefs(
  _db: DbHandle,
  _userId: string,
  prefs: UserPagePrefsMap,
): Promise<void> {
  await apiClient.put('/auth/page-prefs', { pagePrefs: prefs });
}

export async function resetUserPagePrefs(_db: DbHandle, _userId: string): Promise<void> {
  await apiClient.delete('/auth/page-prefs');
}

export async function getModuleDataCounts(
  _db: DbHandle,
  userId: string,
): Promise<ModuleDataCounts> {
  const res = await apiClient.get<{ counts: ModuleDataCounts }>(
    `/admin/users/${encodeURIComponent(userId)}/module-counts`,
  );
  return res.counts;
}
