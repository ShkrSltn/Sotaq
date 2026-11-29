import { eq } from 'drizzle-orm';

import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { createId, nowIso } from './id.js';
import { hashPassword } from './password.js';
import { ensureRoleFeatureDefaults } from './rbac.js';

export function getPrimaryAdminUsername(): string | null {
  const raw = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  return raw && raw.length > 0 ? raw : null;
}

export function isPrimaryAdminUsername(username: string): boolean {
  const primary = getPrimaryAdminUsername();
  if (!primary) {
    return false;
  }
  return username.trim().toLowerCase() === primary;
}

export async function ensureInitialAdmin(): Promise<void> {
  await ensureRoleFeatureDefaults();

  const rawUsername = getPrimaryAdminUsername() ?? '';
  const rawPassword = process.env.ADMIN_PASSWORD ?? '';
  const rawDisplayName = process.env.ADMIN_DISPLAY_NAME?.trim() || 'Admin';

  // Always guarantee the primary .env admin remains active with admin role
  if (rawUsername) {
    const [existingPrimary] = await db
      .select()
      .from(users)
      .where(eq(users.username, rawUsername))
      .limit(1);

    if (existingPrimary) {
      if (existingPrimary.role !== 'admin' || !existingPrimary.isActive) {
        await db
          .update(users)
          .set({ role: 'admin', isActive: true, updatedAt: nowIso() })
          .where(eq(users.id, existingPrimary.id));
        console.log(`[Sotaq Auth] Restored primary admin privileges for "${rawUsername}".`);
      }
      return;
    }
  }

  const existingAdmins = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, 'admin'))
    .limit(1);

  if (existingAdmins.length > 0) {
    return;
  }

  if (!rawUsername || !rawPassword) {
    console.warn(
      '[Sotaq Auth] No admin account exists yet. Set ADMIN_USERNAME and ADMIN_PASSWORD environment variables (min 8 chars) and restart the server.',
    );
    return;
  }

  if (rawPassword.length < 8) {
    throw new Error('[Sotaq Auth] ADMIN_PASSWORD must be at least 8 characters long.');
  }

  const { hash, salt } = await hashPassword(rawPassword);
  const ts = nowIso();

  await db
    .insert(users)
    .values({
      id: createId(),
      username: rawUsername,
      displayName: rawDisplayName,
      passwordHash: hash,
      passwordSalt: salt,
      role: 'admin',
      isActive: true,
      createdAt: ts,
      updatedAt: ts,
    })
    .onConflictDoNothing();

  console.log(`[Sotaq Auth] Initial admin account "${rawUsername}" bootstrapped from ENV.`);
}
