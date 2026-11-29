CREATE TABLE IF NOT EXISTS "roadmaps" (
  "id" text PRIMARY KEY NOT NULL,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "description" text NOT NULL DEFAULT '',
  "start_value" text NOT NULL DEFAULT '',
  "target_value" text NOT NULL DEFAULT '',
  "current_value" text NOT NULL DEFAULT '',
  "accent_color" text NOT NULL DEFAULT '#10B981',
  "layout_direction" text NOT NULL DEFAULT 'vertical',
  "ai_assist_enabled" boolean NOT NULL DEFAULT true,
  "catalog_assist_enabled" boolean NOT NULL DEFAULT true,
  "position" integer NOT NULL DEFAULT 0,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_roadmaps_user" ON "roadmaps" ("user_id", "position");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "roadmap_nodes" (
  "id" text PRIMARY KEY NOT NULL,
  "roadmap_id" text NOT NULL REFERENCES "roadmaps"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "parent_id" text,
  "title" text NOT NULL,
  "description" text NOT NULL DEFAULT '',
  "node_type" text NOT NULL DEFAULT 'step',
  "status" text NOT NULL DEFAULT 'todo',
  "milestone_label" text NOT NULL DEFAULT '',
  "achieved_at" text,
  "color" text,
  "collapsed" boolean NOT NULL DEFAULT false,
  "source" text NOT NULL DEFAULT 'manual',
  "position" integer NOT NULL DEFAULT 0,
  "created_at" text NOT NULL,
  "updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_roadmap_nodes_roadmap" ON "roadmap_nodes" ("roadmap_id", "parent_id", "position");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_roadmap_nodes_user" ON "roadmap_nodes" ("user_id");
