CREATE TABLE IF NOT EXISTS "language_lesson_progress" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "language_id" text NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "lesson_key" text NOT NULL,
  "status" text NOT NULL DEFAULT 'not_started',
  "practice_score" integer NOT NULL DEFAULT 0,
  "completed_at" text,
  "updated_at" text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_language_lesson_progress"
  ON "language_lesson_progress" ("user_id", "language_id", "lesson_key");
