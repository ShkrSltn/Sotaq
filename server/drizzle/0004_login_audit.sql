CREATE TABLE IF NOT EXISTS "auth_login_logs" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text REFERENCES "users"("id") ON DELETE set null,
  "username" text NOT NULL,
  "success" boolean NOT NULL,
  "failure_reason" text,
  "ip_address" text DEFAULT '' NOT NULL,
  "user_agent" text DEFAULT '' NOT NULL,
  "created_at" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_auth_login_logs_created" ON "auth_login_logs" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_auth_login_logs_user" ON "auth_login_logs" USING btree ("user_id", "created_at");
