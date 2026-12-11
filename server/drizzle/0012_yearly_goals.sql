CREATE TABLE IF NOT EXISTS "yearly_plans" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "year" integer NOT NULL,
  "theme" text NOT NULL DEFAULT '',
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_yearly_plans_user_year"
  ON "yearly_plans" ("user_id", "year");

CREATE TABLE IF NOT EXISTS "yearly_goals" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "year" integer NOT NULL,
  "title" text NOT NULL,
  "type" text NOT NULL DEFAULT 'counter',
  "current_value" integer NOT NULL DEFAULT 0,
  "target_value" integer NOT NULL DEFAULT 1,
  "unit" text NOT NULL DEFAULT '',
  "milestones_json" text NOT NULL DEFAULT '[]',
  "done" boolean NOT NULL DEFAULT false,
  "linked_module" text,
  "linked_ref_id" text,
  "linked_label" text NOT NULL DEFAULT '',
  "position" integer NOT NULL DEFAULT 0,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_yearly_goals_user_year"
  ON "yearly_goals" ("user_id", "year", "position");

CREATE TABLE IF NOT EXISTS "yearly_anti_goals" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "year" integer NOT NULL,
  "rule" text NOT NULL,
  "started_at" text NOT NULL,
  "best_streak_days" integer NOT NULL DEFAULT 0,
  "slip_count" integer NOT NULL DEFAULT 0,
  "position" integer NOT NULL DEFAULT 0,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_yearly_anti_goals_user_year"
  ON "yearly_anti_goals" ("user_id", "year", "position");

CREATE TABLE IF NOT EXISTS "yearly_checkins" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "year" integer NOT NULL,
  "week_number" integer NOT NULL,
  "date_range" text NOT NULL DEFAULT '',
  "rating" integer NOT NULL DEFAULT 4,
  "win" text NOT NULL DEFAULT '',
  "adjustment" text NOT NULL DEFAULT '',
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_yearly_checkins_user_year_week"
  ON "yearly_checkins" ("user_id", "year", "week_number");
