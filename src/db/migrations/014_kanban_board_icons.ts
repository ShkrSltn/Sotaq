import type { Migration } from '@/db/migrations/001_initial';

export const migration014KanbanBoardIcons: Migration = {
  version: 14,
  name: 'kanban_board_icons',
  async up(db) {
    await db.execAsync(`
      ALTER TABLE kanban_boards ADD COLUMN icon TEXT NOT NULL DEFAULT 'kanban';
    `);
  },
};
