import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { useDatabaseState } from '@/db/provider';
import {
  authenticateUser,
  buildDefaultUserPagePrefs,
  changeMyPassword,
  computeEffectiveFeatures,
  getAuthConfig,
  getCurrentSessionUser,
  getUserPagePrefs,
  logoutAllSessions,
  logoutCurrentSession,
  registerUser,
  type RegistrationMode,
  resetUserPagePrefs,
  saveUserPagePrefs,
  updateMyLocale,
} from '@/features/auth/auth-repository';
import {
  CONTROLLABLE_FEATURE_KEYS,
  type ControllableFeatureKey,
  type FeatureAccessMap,
  type UserPagePrefsMap,
  type UserRecord,
} from '@/features/auth/types';
import type { FeatureKey } from '@/features/registry';
import { getLocale, reconcileAccountLocale, shouldPushLocaleToAccount, useLocale } from '@/i18n';
import { setApiUnauthorizedListener } from '@/services/api-client';

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

const EMPTY_FEATURES: FeatureAccessMap = {
  home: true,
  calendar: false,
  kanban: false,
  todos: false,
  habits: false,
  focus: false,
  notes: false,
  language: false,
  roadmap: false,
  goals: false,
  cinema: false,
  admin: false,
};

function mergeEffectiveWithPrefs(
  allowed: FeatureAccessMap,
  prefs: UserPagePrefsMap,
): FeatureAccessMap {
  const merged: FeatureAccessMap = { ...allowed };
  for (const key of CONTROLLABLE_FEATURE_KEYS) {
    merged[key] = Boolean(allowed[key] && prefs[key]?.enabled !== false);
  }
  return merged;
}

type AuthContextValue = {
  status: AuthStatus;
  user: UserRecord | null;
  registrationMode: RegistrationMode;
  allowedFeatures: FeatureAccessMap;
  pagePrefs: UserPagePrefsMap;
  features: FeatureAccessMap;
  orderedControllableKeys: ControllableFeatureKey[];
  canAccess: (key: FeatureKey) => boolean;
  setMyPageEnabled: (key: ControllableFeatureKey, enabled: boolean) => Promise<void>;
  moveMyPage: (key: ControllableFeatureKey, delta: -1 | 1) => Promise<void>;
  reorderMyPage: (
    draggedKey: ControllableFeatureKey,
    targetKey: ControllableFeatureKey,
    position: 'before' | 'after',
  ) => Promise<void>;
  applyMyPagePreset: (enabledKeys: readonly ControllableFeatureKey[]) => Promise<void>;
  resetMyPagePrefs: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  register: (input: {
    username: string;
    displayName: string;
    password: string;
    inviteCode?: string;
    locale?: 'ru' | 'en';
  }) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  refreshAuth: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function syncLocaleFromAccount(accountLocale: string | null | undefined) {
  if (shouldPushLocaleToAccount()) {
    const chosen = getLocale();
    if (chosen !== accountLocale) {
      void updateMyLocale(chosen).catch(() => {});
    }
    return;
  }
  reconcileAccountLocale(accountLocale);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  useLocale();

  const { db, status: dbStatus } = useDatabaseState();

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserRecord | null>(null);
  const [registrationMode, setRegistrationMode] = useState<RegistrationMode>('invite');
  const [allowedFeatures, setAllowedFeatures] = useState<FeatureAccessMap>(EMPTY_FEATURES);
  const [pagePrefs, setPagePrefs] = useState<UserPagePrefsMap>(() => buildDefaultUserPagePrefs());

  const loadState = useCallback(async () => {
    if (!db) {
      return;
    }
    try {
      const sessionUser = await getCurrentSessionUser(db);
      if (!sessionUser) {
        setUser(null);
        setAllowedFeatures(EMPTY_FEATURES);
        setPagePrefs(buildDefaultUserPagePrefs());
        setStatus('unauthenticated');
        return;
      }

      const [allowed, prefs] = await Promise.all([
        computeEffectiveFeatures(db, sessionUser),
        getUserPagePrefs(db, sessionUser.id),
      ]);
      setUser(sessionUser);
      syncLocaleFromAccount(sessionUser.locale);
      setAllowedFeatures(allowed);
      setPagePrefs(prefs);
      setStatus('authenticated');
    } catch {
      setUser(null);
      setAllowedFeatures(EMPTY_FEATURES);
      setPagePrefs(buildDefaultUserPagePrefs());
      setStatus('unauthenticated');
    }
  }, [db]);

  useEffect(() => {
    setApiUnauthorizedListener(() => {
      setUser(null);
      setAllowedFeatures(EMPTY_FEATURES);
      setPagePrefs(buildDefaultUserPagePrefs());
      setStatus('unauthenticated');
    });
    return () => setApiUnauthorizedListener(null);
  }, []);

  useEffect(() => {
    if (dbStatus !== 'ready' || !db) {
      return;
    }
    const database = db;
    let cancelled = false;

    async function boot() {
      try {
        const [config, sessionUser] = await Promise.all([
          getAuthConfig(),
          getCurrentSessionUser(database),
        ]);
        if (cancelled) {
          return;
        }
        setRegistrationMode(config.registrationMode);
        if (!sessionUser) {
          setUser(null);
          setAllowedFeatures(EMPTY_FEATURES);
          setPagePrefs(buildDefaultUserPagePrefs());
          setStatus('unauthenticated');
          return;
        }

        const [allowed, prefs] = await Promise.all([
          computeEffectiveFeatures(database, sessionUser),
          getUserPagePrefs(database, sessionUser.id),
        ]);
        if (cancelled) {
          return;
        }
        setUser(sessionUser);
        syncLocaleFromAccount(sessionUser.locale);
        setAllowedFeatures(allowed);
        setPagePrefs(prefs);
        setStatus('authenticated');
      } catch {
        if (!cancelled) {
          setUser(null);
          setAllowedFeatures(EMPTY_FEATURES);
          setPagePrefs(buildDefaultUserPagePrefs());
          setStatus('unauthenticated');
        }
      }
    }

    boot();

    return () => {
      cancelled = true;
    };
  }, [db, dbStatus]);

  const login = useCallback(
    async (username: string, password: string) => {
      if (!db) {
        return;
      }
      const authed = await authenticateUser(db, username, password);
      const [allowed, prefs] = await Promise.all([
        computeEffectiveFeatures(db, authed),
        getUserPagePrefs(db, authed.id),
      ]);
      setUser(authed);
      syncLocaleFromAccount(authed.locale);
      setAllowedFeatures(allowed);
      setPagePrefs(prefs);
      setStatus('authenticated');
    },
    [db],
  );

  const register = useCallback(
    async (input: {
      username: string;
      displayName: string;
      password: string;
      inviteCode?: string;
      locale?: 'ru' | 'en';
    }) => {
      if (!db) {
        return;
      }
      const authed = await registerUser(db, input);
      const [allowed, prefs] = await Promise.all([
        computeEffectiveFeatures(db, authed),
        getUserPagePrefs(db, authed.id),
      ]);
      setUser(authed);
      syncLocaleFromAccount(authed.locale);
      setAllowedFeatures(allowed);
      setPagePrefs(prefs);
      setStatus('authenticated');
    },
    [db],
  );

  const logout = useCallback(async () => {
    if (!db) {
      return;
    }
    await logoutCurrentSession(db);
    setUser(null);
    setAllowedFeatures(EMPTY_FEATURES);
    setPagePrefs(buildDefaultUserPagePrefs());
    setStatus('unauthenticated');
  }, [db]);

  const logoutAll = useCallback(async () => {
    await logoutAllSessions();
    setUser(null);
    setAllowedFeatures(EMPTY_FEATURES);
    setPagePrefs(buildDefaultUserPagePrefs());
    setStatus('unauthenticated');
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await changeMyPassword(currentPassword, newPassword);
  }, []);

  const orderedControllableKeys = useMemo(() => {
    return [...CONTROLLABLE_FEATURE_KEYS].sort(
      (a, b) => (pagePrefs[a]?.position ?? 0) - (pagePrefs[b]?.position ?? 0),
    );
  }, [pagePrefs]);

  const features = useMemo(
    () => mergeEffectiveWithPrefs(allowedFeatures, pagePrefs),
    [allowedFeatures, pagePrefs],
  );

  const setMyPageEnabled = useCallback(
    async (key: ControllableFeatureKey, enabled: boolean) => {
      if (!user || !db) return;
      const next: UserPagePrefsMap = {
        ...pagePrefs,
        [key]: { ...pagePrefs[key], enabled },
      };
      setPagePrefs(next);
      await saveUserPagePrefs(db, user.id, next);
    },
    [db, pagePrefs, user],
  );

  const moveMyPage = useCallback(
    async (key: ControllableFeatureKey, delta: -1 | 1) => {
      if (!user || !db) return;
      const sorted = [...CONTROLLABLE_FEATURE_KEYS].sort(
        (a, b) => (pagePrefs[a]?.position ?? 0) - (pagePrefs[b]?.position ?? 0),
      );
      const allowedOnly = sorted.filter((k) => allowedFeatures[k]);
      const idx = allowedOnly.indexOf(key);
      const targetIdx = idx + delta;
      if (idx < 0 || targetIdx < 0 || targetIdx >= allowedOnly.length) {
        return;
      }
      const otherKey = allowedOnly[targetIdx];
      const fullIdxA = sorted.indexOf(key);
      const fullIdxB = sorted.indexOf(otherKey);
      const reordered = [...sorted];
      reordered[fullIdxA] = otherKey;
      reordered[fullIdxB] = key;

      const next = { ...pagePrefs };
      reordered.forEach((k, position) => {
        next[k] = { ...next[k], position };
      });
      setPagePrefs(next);
      await saveUserPagePrefs(db, user.id, next);
    },
    [allowedFeatures, db, pagePrefs, user],
  );

  const reorderMyPage = useCallback(
    async (
      draggedKey: ControllableFeatureKey,
      targetKey: ControllableFeatureKey,
      position: 'before' | 'after',
    ) => {
      if (!user || !db || draggedKey === targetKey) return;
      const sorted = [...CONTROLLABLE_FEATURE_KEYS].sort(
        (a, b) => (pagePrefs[a]?.position ?? 0) - (pagePrefs[b]?.position ?? 0),
      );
      const withoutDragged = sorted.filter((k) => k !== draggedKey);
      const targetIdx = withoutDragged.indexOf(targetKey);
      if (targetIdx < 0) return;

      const insertIdx = position === 'after' ? targetIdx + 1 : targetIdx;
      const reordered = [
        ...withoutDragged.slice(0, insertIdx),
        draggedKey,
        ...withoutDragged.slice(insertIdx),
      ];

      const next = { ...pagePrefs };
      reordered.forEach((k, pos) => {
        next[k] = { ...next[k], position: pos };
      });
      setPagePrefs(next);
      await saveUserPagePrefs(db, user.id, next);
    },
    [db, pagePrefs, user],
  );

  const applyMyPagePreset = useCallback(
    async (enabledKeys: readonly ControllableFeatureKey[]) => {
      if (!user || !db) return;
      const enabledSet = new Set<ControllableFeatureKey>(enabledKeys);
      const next = { ...pagePrefs };
      for (const key of CONTROLLABLE_FEATURE_KEYS) {
        next[key] = { ...next[key], enabled: enabledSet.has(key) };
      }
      setPagePrefs(next);
      await saveUserPagePrefs(db, user.id, next);
    },
    [db, pagePrefs, user],
  );

  const resetMyPagePrefs = useCallback(async () => {
    if (!user || !db) return;
    await resetUserPagePrefs(db, user.id);
    setPagePrefs(buildDefaultUserPagePrefs());
  }, [db, user]);

  const canAccess = useCallback((key: FeatureKey) => Boolean(features[key]), [features]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      registrationMode,
      allowedFeatures,
      pagePrefs,
      features,
      orderedControllableKeys,
      canAccess,
      setMyPageEnabled,
      moveMyPage,
      reorderMyPage,
      applyMyPagePreset,
      resetMyPagePrefs,
      login,
      register,
      logout,
      logoutAll,
      changePassword,
      refreshAuth: loadState,
    }),
    [
      status,
      user,
      registrationMode,
      allowedFeatures,
      pagePrefs,
      features,
      orderedControllableKeys,
      canAccess,
      setMyPageEnabled,
      moveMyPage,
      reorderMyPage,
      applyMyPagePreset,
      resetMyPagePrefs,
      login,
      register,
      logout,
      logoutAll,
      changePassword,
      loadState,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
