import type { FeatureKey } from '@/features/registry';

export type UserRole = 'admin' | 'user';

export type UserRecord = {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  locale: 'ru' | 'en';
  isActive: boolean;
  isPrimaryAdmin?: boolean;
  lastLoginAt?: string | null;
  loginCount?: number;
  activeSessionCount?: number;
  createdAt: string;
  updatedAt: string;
};

export type LoginLogRecord = {
  id: string;
  userId: string | null;
  username: string;
  displayName: string | null;
  role: UserRole | null;
  success: boolean;
  failureReason: string | null;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
};

export type ControllableFeatureKey = Exclude<FeatureKey, 'home' | 'admin'>;

export const CONTROLLABLE_FEATURE_KEYS: readonly ControllableFeatureKey[] = [
  'calendar',
  'kanban',
  'todos',
  'habits',
  'focus',
  'notes',
  'language',
  'roadmap',
  'goals',
  'cinema',
] as const;

export type FeatureAccessMap = Record<FeatureKey, boolean>;

export type RoleFeatureMatrix = Record<UserRole, Record<ControllableFeatureKey, boolean>>;

export type UserFeatureOverrideState = 'inherit' | 'allow' | 'deny';

export type UserFeatureOverridesMap = Partial<Record<ControllableFeatureKey, boolean>>;

export type UserPagePref = {
  enabled: boolean;
  position: number;
};

export type UserPagePrefsMap = Record<ControllableFeatureKey, UserPagePref>;

export type ModuleDataCounts = Record<ControllableFeatureKey, { count: number; label: string }>;
