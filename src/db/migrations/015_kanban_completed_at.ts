import type { Migration } from '@/db/migrations/001_initial';

export const migration015KanbanCompletedAt: Migration = {
  version: 15,
  name: 'kanban_completed_at',
  async up(db) {
    await db.execAsync(`
      ALTER TABLE kanban_cards ADD COLUMN completed_at TEXT;
      UPDATE kanban_cards
      SET completed_at = updated_at
      WHERE completed_at IS NULL
        AND column_id IN (SELECT id FROM kanban_columns WHERE is_done_column = 1);
    `);
  },
};
