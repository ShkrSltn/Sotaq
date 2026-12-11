import { and, eq } from 'drizzle-orm';

import { db } from '../db/index.js';
import { roleFeatures, userFeatureOverrides, userPagePrefs } from '../db/schema.js';
import { nowIso } from './id.js';

export type UserRole = 'admin' | 'user';
export type FeatureKey =
  | 'home'
  | 'calendar'
  | 'kanban'
  | 'todos'
  | 'habits'
  | 'focus'
  | 'notes'
  | 'language'
  | 'roadmap'
  | 'goals'
  | 'cinema'
  | 'admin';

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
export type UserPagePrefsMap = Record<ControllableFeatureKey, { enabled: boolean; position: number }>;

export function buildDefaultPagePrefs(): UserPagePrefsMap {
  const result = {} as UserPagePrefsMap;
  CONTROLLABLE_FEATURE_KEYS.forEach((key, idx) => {
    result[key] = { enabled: true, position: idx };
  });
  return result;
}

export async function ensureRoleFeatureDefaults(): Promise<void> {
  const existing = await db.select().from(roleFeatures);
  const existingKeys = new Set(existing.map((r) => `${r.role}:${r.featureKey}`));

  const toInsert: { role: string; featureKey: string; enabled: boolean }[] = [];
  for (const role of ['admin', 'user'] as const) {
    for (const key of CONTROLLABLE_FEATURE_KEYS) {
      if (!existingKeys.has(`${role}:${key}`)) {
        toInsert.push({ role, featureKey: key, enabled: true });
      }
    }
  }

  if (toInsert.length > 0) {
    await db.insert(roleFeatures).values(toInsert).onConflictDoNothing();
  }
}

export async function getRoleFeatureMatrix(): Promise<RoleFeatureMatrix> {
  await ensureRoleFeatureDefaults();
  const rows = await db.select().from(roleFeatures);
  const matrix: RoleFeatureMatrix = {
    admin: {
      calendar: true,
      kanban: true,
      todos: true,
      habits: true,
      focus: true,
      notes: true,
      language: true,
      roadmap: true,
      goals: true,
      cinema: true,
    },
    user: {
      calendar: true,
      kanban: true,
      todos: true,
      habits: true,
      focus: true,
      notes: true,
      language: true,
      roadmap: true,
      goals: true,
      cinema: true,
    },
  };

  for (const row of rows) {
    if (
      (row.role === 'admin' || row.role === 'user') &&
      CONTROLLABLE_FEATURE_KEYS.includes(row.featureKey as ControllableFeatureKey)
    ) {
      matrix[row.role][row.featureKey as ControllableFeatureKey] = row.enabled;
    }
  }
  return matrix;
}

export async function computeEffectiveFeatures(
  userId: string,
  role: UserRole,
): Promise<FeatureAccessMap> {
  const matrix = await getRoleFeatureMatrix();
  const overrides = await db
    .select()
    .from(userFeatureOverrides)
    .where(eq(userFeatureOverrides.userId, userId));

  const overrideMap = new Map<string, boolean>();
  for (const ov of overrides) {
    overrideMap.set(ov.featureKey, ov.enabled);
  }

  const access: FeatureAccessMap = {
    home: true,
    admin: role === 'admin',
    calendar: true,
    kanban: true,
    todos: true,
    habits: true,
    focus: true,
    notes: true,
    language: true,
    roadmap: true,
    goals: true,
    cinema: true,
  };

  for (const key of CONTROLLABLE_FEATURE_KEYS) {
    if (role === 'admin') {
      access[key] = true;
    } else if (overrideMap.has(key)) {
      access[key] = overrideMap.get(key) === true;
    } else {
      access[key] = matrix[role][key];
    }
  }

  return access;
}

export async function getUserPagePrefsMap(userId: string): Promise<UserPagePrefsMap> {
  const defaults = buildDefaultPagePrefs();
  const rows = await db
    .select()
    .from(userPagePrefs)
    .where(eq(userPagePrefs.userId, userId));

  for (const row of rows) {
    if (CONTROLLABLE_FEATURE_KEYS.includes(row.featureKey as ControllableFeatureKey)) {
      defaults[row.featureKey as ControllableFeatureKey] = {
        enabled: row.enabled,
        position: row.position,
      };
    }
  }
  return defaults;
}

export async function saveUserPagePrefsMap(userId: string, prefs: UserPagePrefsMap): Promise<void> {
  const ts = nowIso();
  for (const key of CONTROLLABLE_FEATURE_KEYS) {
    const entry = prefs[key] ?? { enabled: true, position: 0 };
    await db
      .insert(userPagePrefs)
      .values({
        userId,
        featureKey: key,
        enabled: entry.enabled,
        position: entry.position,
        updatedAt: ts,
      })
      .onConflictDoUpdate({
        target: [userPagePrefs.userId, userPagePrefs.featureKey],
        set: {
          enabled: entry.enabled,
          position: entry.position,
          updatedAt: ts,
        },
      });
  }
}

export async function setUserFeatureOverrideRow(
  userId: string,
  featureKey: ControllableFeatureKey,
  state: 'inherit' | 'allow' | 'deny',
): Promise<void> {
  if (state === 'inherit') {
    await db
      .delete(userFeatureOverrides)
      .where(
        and(
          eq(userFeatureOverrides.userId, userId),
          eq(userFeatureOverrides.featureKey, featureKey),
        ),
      );
    return;
  }

  const enabled = state === 'allow';
  await db
    .insert(userFeatureOverrides)
    .values({ userId, featureKey, enabled })
    .onConflictDoUpdate({
      target: [userFeatureOverrides.userId, userFeatureOverrides.featureKey],
      set: { enabled },
    });
}
