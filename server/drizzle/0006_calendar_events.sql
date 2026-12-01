CREATE TABLE IF NOT EXISTS "calendar_events" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "description" text NOT NULL DEFAULT '',
  "event_type" text NOT NULL DEFAULT 'event',
  "date_key" text NOT NULL,
  "start_minute" integer NOT NULL DEFAULT 540,
  "end_minute" integer NOT NULL DEFAULT 600,
  "is_all_day" boolean NOT NULL DEFAULT false,
  "color" text NOT NULL DEFAULT '#38BDF8',
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_calendar_events_user_date" ON "calendar_events" ("user_id", "date_key", "start_minute");
