CREATE TABLE IF NOT EXISTS "language_grammar_rules" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "language_id" text NOT NULL REFERENCES "languages"("id") ON DELETE CASCADE,
  "rule_key" text NOT NULL,
  "level" text NOT NULL DEFAULT 'A1',
  "title" text NOT NULL,
  "summary" text NOT NULL DEFAULT '',
  "explanation" text NOT NULL DEFAULT '',
  "formula" text NOT NULL DEFAULT '',
  "examples_json" text NOT NULL DEFAULT '[]',
  "occurrences" integer NOT NULL DEFAULT 1,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_language_grammar_rule"
  ON "language_grammar_rules" ("user_id", "language_id", "rule_key");

CREATE INDEX IF NOT EXISTS "idx_language_grammar_rules_lang"
  ON "language_grammar_rules" ("user_id", "language_id", "level");
