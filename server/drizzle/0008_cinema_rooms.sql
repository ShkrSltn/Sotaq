CREATE TABLE IF NOT EXISTS "cinema_rooms" (
  "id" text PRIMARY KEY NOT NULL,
  "code" text NOT NULL UNIQUE,
  "invite_key" text NOT NULL,
  "host_user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "title" text NOT NULL DEFAULT '',
  "source_type" text NOT NULL DEFAULT 'none',
  "source_url" text NOT NULL DEFAULT '',
  "allow_guest_control" boolean NOT NULL DEFAULT true,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_cinema_rooms_host"
  ON "cinema_rooms" ("host_user_id", "is_active", "updated_at");
