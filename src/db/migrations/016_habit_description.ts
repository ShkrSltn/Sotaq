import type { Migration } from '@/db/migrations/001_initial';

export const migration016HabitDescription: Migration = {
  version: 16,
  name: 'habit_description',
  async up(db) {
    await db.execAsync(`
      ALTER TABLE habits ADD COLUMN description TEXT NOT NULL DEFAULT '';
    `);
  },
};
