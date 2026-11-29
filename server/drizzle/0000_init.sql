CREATE TABLE "analyzed_sentences" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"language_id" text NOT NULL,
	"original_text" text NOT NULL,
	"translation" text DEFAULT '' NOT NULL,
	"grammar_summary" text DEFAULT '' NOT NULL,
	"rules_json" text DEFAULT '[]' NOT NULL,
	"tokens_json" text DEFAULT '[]' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "focus_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"mode" text DEFAULT 'focus' NOT NULL,
	"duration_seconds" integer NOT NULL,
	"elapsed_seconds" integer NOT NULL,
	"completed" boolean DEFAULT false NOT NULL,
	"linked_type" text,
	"linked_id" text,
	"linked_title" text DEFAULT '' NOT NULL,
	"started_at" text NOT NULL,
	"ended_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "focus_settings" (
	"user_id" text PRIMARY KEY NOT NULL,
	"focus_minutes" integer DEFAULT 25 NOT NULL,
	"short_break_minutes" integer DEFAULT 5 NOT NULL,
	"long_break_minutes" integer DEFAULT 15 NOT NULL,
	"daily_goal_minutes" integer DEFAULT 100 NOT NULL,
	"sound_enabled" boolean DEFAULT true NOT NULL,
	"auto_start_breaks" boolean DEFAULT false NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "habit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"habit_id" text NOT NULL,
	"user_id" text NOT NULL,
	"date_key" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "habits" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"color" text DEFAULT '#3B82F6' NOT NULL,
	"icon" text DEFAULT 'checkCircle' NOT NULL,
	"target_per_week" integer DEFAULT 7 NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kanban_board_colors" (
	"id" text PRIMARY KEY NOT NULL,
	"board_id" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"color" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kanban_boards" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"icon" text DEFAULT 'kanban' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kanban_card_subtasks" (
	"id" text PRIMARY KEY NOT NULL,
	"card_id" text NOT NULL,
	"title" text NOT NULL,
	"is_done" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kanban_cards" (
	"id" text PRIMARY KEY NOT NULL,
	"board_id" text NOT NULL,
	"column_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"priority" text DEFAULT 'medium' NOT NULL,
	"due_date" text,
	"color_id" text,
	"completed_at" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kanban_columns" (
	"id" text PRIMARY KEY NOT NULL,
	"board_id" text NOT NULL,
	"title" text NOT NULL,
	"accent" text DEFAULT '#6B7280' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"is_done_column" boolean DEFAULT false NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "languages" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"native_lang" text DEFAULT 'ru' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "note_blocks" (
	"id" text PRIMARY KEY NOT NULL,
	"page_id" text NOT NULL,
	"type" text DEFAULT 'paragraph' NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"checked" boolean DEFAULT false NOT NULL,
	"collapsed" boolean DEFAULT false NOT NULL,
	"toggle_body" text DEFAULT '' NOT NULL,
	"indent_level" integer DEFAULT 0 NOT NULL,
	"block_color" text,
	"linked_page_id" text,
	"position" integer DEFAULT 0 NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "note_pages" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"parent_id" text,
	"title" text DEFAULT '' NOT NULL,
	"icon" text DEFAULT 'notes' NOT NULL,
	"is_favorite" boolean DEFAULT false NOT NULL,
	"cover_color" text,
	"full_width" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role_features" (
	"role" text NOT NULL,
	"feature_key" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	CONSTRAINT "role_features_role_feature_key_pk" PRIMARY KEY("role","feature_key")
);
--> statement-breakpoint
CREATE TABLE "sentence_word_links" (
	"id" text PRIMARY KEY NOT NULL,
	"sentence_id" text NOT NULL,
	"word_id" text NOT NULL,
	"surface_form" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"refresh_token_hash" text NOT NULL,
	"expires_at" text NOT NULL,
	"created_at" text NOT NULL,
	"last_active_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "todo_lists" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"icon" text DEFAULT 'list' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "todos" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"list_id" text,
	"title" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"is_done" boolean DEFAULT false NOT NULL,
	"priority" text DEFAULT 'medium' NOT NULL,
	"due_date" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_feature_overrides" (
	"user_id" text NOT NULL,
	"feature_key" text NOT NULL,
	"enabled" boolean NOT NULL,
	CONSTRAINT "user_feature_overrides_user_id_feature_key_pk" PRIMARY KEY("user_id","feature_key")
);
--> statement-breakpoint
CREATE TABLE "user_page_prefs" (
	"user_id" text NOT NULL,
	"feature_key" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "user_page_prefs_user_id_feature_key_pk" PRIMARY KEY("user_id","feature_key")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"display_name" text NOT NULL,
	"password_hash" text NOT NULL,
	"password_salt" text NOT NULL,
	"role" text DEFAULT 'user' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "vocab_examples" (
	"id" text PRIMARY KEY NOT NULL,
	"word_id" text NOT NULL,
	"sentence" text NOT NULL,
	"translation" text DEFAULT '' NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vocab_words" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"language_id" text NOT NULL,
	"term" text NOT NULL,
	"reading" text DEFAULT '' NOT NULL,
	"part_of_speech" text DEFAULT '' NOT NULL,
	"translation" text DEFAULT '' NOT NULL,
	"explanation" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"review_count" integer DEFAULT 0 NOT NULL,
	"next_review_at" text,
	"interval_days" double precision DEFAULT 0 NOT NULL,
	"ease_factor" double precision DEFAULT 2.5 NOT NULL,
	"last_reviewed_at" text,
	"ai_payload_json" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "analyzed_sentences" ADD CONSTRAINT "analyzed_sentences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "analyzed_sentences" ADD CONSTRAINT "analyzed_sentences_language_id_languages_id_fk" FOREIGN KEY ("language_id") REFERENCES "public"."languages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "focus_settings" ADD CONSTRAINT "focus_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habit_logs" ADD CONSTRAINT "habit_logs_habit_id_habits_id_fk" FOREIGN KEY ("habit_id") REFERENCES "public"."habits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habit_logs" ADD CONSTRAINT "habit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "habits" ADD CONSTRAINT "habits_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kanban_board_colors" ADD CONSTRAINT "kanban_board_colors_board_id_kanban_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."kanban_boards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kanban_boards" ADD CONSTRAINT "kanban_boards_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kanban_card_subtasks" ADD CONSTRAINT "kanban_card_subtasks_card_id_kanban_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."kanban_cards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kanban_cards" ADD CONSTRAINT "kanban_cards_board_id_kanban_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."kanban_boards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kanban_cards" ADD CONSTRAINT "kanban_cards_column_id_kanban_columns_id_fk" FOREIGN KEY ("column_id") REFERENCES "public"."kanban_columns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kanban_cards" ADD CONSTRAINT "kanban_cards_color_id_kanban_board_colors_id_fk" FOREIGN KEY ("color_id") REFERENCES "public"."kanban_board_colors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kanban_columns" ADD CONSTRAINT "kanban_columns_board_id_kanban_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."kanban_boards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "languages" ADD CONSTRAINT "languages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note_blocks" ADD CONSTRAINT "note_blocks_page_id_note_pages_id_fk" FOREIGN KEY ("page_id") REFERENCES "public"."note_pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note_blocks" ADD CONSTRAINT "note_blocks_linked_page_id_note_pages_id_fk" FOREIGN KEY ("linked_page_id") REFERENCES "public"."note_pages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note_pages" ADD CONSTRAINT "note_pages_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sentence_word_links" ADD CONSTRAINT "sentence_word_links_sentence_id_analyzed_sentences_id_fk" FOREIGN KEY ("sentence_id") REFERENCES "public"."analyzed_sentences"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sentence_word_links" ADD CONSTRAINT "sentence_word_links_word_id_vocab_words_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."vocab_words"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "todo_lists" ADD CONSTRAINT "todo_lists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "todos" ADD CONSTRAINT "todos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "todos" ADD CONSTRAINT "todos_list_id_todo_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."todo_lists"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_feature_overrides" ADD CONSTRAINT "user_feature_overrides_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_page_prefs" ADD CONSTRAINT "user_page_prefs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vocab_examples" ADD CONSTRAINT "vocab_examples_word_id_vocab_words_id_fk" FOREIGN KEY ("word_id") REFERENCES "public"."vocab_words"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vocab_words" ADD CONSTRAINT "vocab_words_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vocab_words" ADD CONSTRAINT "vocab_words_language_id_languages_id_fk" FOREIGN KEY ("language_id") REFERENCES "public"."languages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_analyzed_sentences_lang" ON "analyzed_sentences" USING btree ("user_id","language_id","position");--> statement-breakpoint
CREATE INDEX "idx_focus_sessions_user_date" ON "focus_sessions" USING btree ("user_id","ended_at");--> statement-breakpoint
CREATE INDEX "idx_focus_sessions_user_mode_date" ON "focus_sessions" USING btree ("user_id","mode","ended_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_habit_logs_habit_date" ON "habit_logs" USING btree ("habit_id","date_key");--> statement-breakpoint
CREATE INDEX "idx_habit_logs_user_date" ON "habit_logs" USING btree ("user_id","date_key");--> statement-breakpoint
CREATE INDEX "idx_habits_user_pos" ON "habits" USING btree ("user_id","archived","position");--> statement-breakpoint
CREATE INDEX "idx_kanban_board_colors_board" ON "kanban_board_colors" USING btree ("board_id","position");--> statement-breakpoint
CREATE INDEX "idx_kanban_boards_user" ON "kanban_boards" USING btree ("user_id","position");--> statement-breakpoint
CREATE INDEX "idx_kanban_subtasks_card" ON "kanban_card_subtasks" USING btree ("card_id","position");--> statement-breakpoint
CREATE INDEX "idx_kanban_cards_column" ON "kanban_cards" USING btree ("column_id","position");--> statement-breakpoint
CREATE INDEX "idx_kanban_cards_board" ON "kanban_cards" USING btree ("board_id");--> statement-breakpoint
CREATE INDEX "idx_kanban_columns_board" ON "kanban_columns" USING btree ("board_id","position");--> statement-breakpoint
CREATE INDEX "idx_languages_user" ON "languages" USING btree ("user_id","position");--> statement-breakpoint
CREATE INDEX "idx_note_blocks_page" ON "note_blocks" USING btree ("page_id","position");--> statement-breakpoint
CREATE INDEX "idx_note_pages_user_parent" ON "note_pages" USING btree ("user_id","parent_id","position");--> statement-breakpoint
CREATE INDEX "idx_sentence_word_links_sentence" ON "sentence_word_links" USING btree ("sentence_id");--> statement-breakpoint
CREATE INDEX "idx_sessions_user" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_sessions_refresh_hash" ON "sessions" USING btree ("refresh_token_hash");--> statement-breakpoint
CREATE INDEX "idx_todo_lists_user" ON "todo_lists" USING btree ("user_id","position");--> statement-breakpoint
CREATE INDEX "idx_todos_user_list" ON "todos" USING btree ("user_id","list_id","is_done","position");--> statement-breakpoint
CREATE INDEX "idx_todos_due_date" ON "todos" USING btree ("user_id","due_date");--> statement-breakpoint
CREATE INDEX "idx_user_page_prefs_user" ON "user_page_prefs" USING btree ("user_id","position");--> statement-breakpoint
CREATE INDEX "idx_users_username" ON "users" USING btree ("username");--> statement-breakpoint
CREATE INDEX "idx_vocab_examples_word" ON "vocab_examples" USING btree ("word_id","position");--> statement-breakpoint
CREATE INDEX "idx_vocab_words_lang_status" ON "vocab_words" USING btree ("user_id","language_id","status","position");