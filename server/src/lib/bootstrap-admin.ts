import { eq } from 'drizzle-orm';

import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { createId, nowIso } from './id.js';
import { hashPassword } from './password.js';
import { ensureRoleFeatureDefaults } from './rbac.js';

export async function ensureInitialAdmin(): Promise<void> {
  await ensureRoleFeatureDefaults();

  const existingAdmins = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, 'admin'))
    .limit(1);

  if (existingAdmins.length > 0) {
    return;
  }

  const rawUsername = process.env.ADMIN_USERNAME?.trim().toLowerCase() ?? '';
  const rawPassword = process.env.ADMIN_PASSWORD ?? '';
  const rawDisplayName = process.env.ADMIN_DISPLAY_NAME?.trim() || 'Admin';

  if (!rawUsername || !rawPassword) {
    console.warn(
      '[Sotaq Auth] No admin account exists yet. Set ADMIN_USERNAME and ADMIN_PASSWORD environment variables (min 8 chars) and restart the server.',
    );
    return;
  }

  if (rawPassword.length < 8) {
    throw new Error(
      '[Sotaq Auth] ADMIN_PASSWORD must be at least 8 characters long.',
    );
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
