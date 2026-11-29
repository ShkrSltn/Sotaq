import type { Migration } from '@/db/migrations/001_initial';

export const migration013TodoListIcons: Migration = {
  version: 13,
  name: 'todo_list_icons',
  async up(db) {
    await db.execAsync(`
      ALTER TABLE todo_lists ADD COLUMN icon TEXT NOT NULL DEFAULT 'list';
    `);
  },
};
