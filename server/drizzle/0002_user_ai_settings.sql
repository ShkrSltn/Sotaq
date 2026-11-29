CREATE TABLE IF NOT EXISTS "user_ai_settings" (
  "user_id" text PRIMARY KEY NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "provider" text DEFAULT 'openai' NOT NULL,
  "model" text DEFAULT 'gpt-6-luna' NOT NULL,
  "api_key_encrypted" text,
  "api_key_last4" text,
  "updated_at" text NOT NULL
);
