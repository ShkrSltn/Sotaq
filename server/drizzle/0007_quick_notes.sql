ALTER TABLE "todos" ADD COLUMN IF NOT EXISTS "is_pinned" boolean NOT NULL DEFAULT false;
ALTER TABLE "todos" ADD COLUMN IF NOT EXISTS "is_archived" boolean NOT NULL DEFAULT false;
ALTER TABLE "todos" ADD COLUMN IF NOT EXISTS "color" text NOT NULL DEFAULT 'default';
CREATE INDEX IF NOT EXISTS "idx_todos_user_pin_arch"
  ON "todos" ("user_id", "is_archived", "is_pinned", "updated_at");
