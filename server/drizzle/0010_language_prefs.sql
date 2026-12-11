CREATE TABLE IF NOT EXISTS "language_user_prefs" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "enabled_tabs_json" text NOT NULL DEFAULT '["studio","curriculum","cheatsheet","board","sentences"]',
  "updated_at" text NOT NULL
);
