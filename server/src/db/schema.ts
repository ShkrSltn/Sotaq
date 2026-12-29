import {
  boolean,
  customType,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

import type { DocNode } from '../lib/note-doc.js';

// ============================================================================
// 1. AUTH & RBAC
// ============================================================================

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    username: text('username').notNull().unique(),
    displayName: text('display_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    passwordSalt: text('password_salt').notNull(),
    role: text('role').notNull().default('user'), // 'admin' | 'user'
    locale: text('locale').notNull().default('ru'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('idx_users_username').on(table.username)],
);

export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    refreshTokenHash: text('refresh_token_hash').notNull(),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
    lastActiveAt: text('last_active_at').notNull(),
  },
  (table) => [
    index('idx_sessions_user').on(table.userId),
    uniqueIndex('idx_sessions_refresh_hash').on(table.refreshTokenHash),
  ],
);

export const roleFeatures = pgTable(
  'role_features',
  {
    role: text('role').notNull(),
    featureKey: text('feature_key').notNull(),
    enabled: boolean('enabled').notNull().default(true),
  },
  (table) => [primaryKey({ columns: [table.role, table.featureKey] })],
);

export const userFeatureOverrides = pgTable(
  'user_feature_overrides',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    featureKey: text('feature_key').notNull(),
    enabled: boolean('enabled').notNull(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.featureKey] })],
);

export const userPagePrefs = pgTable(
  'user_page_prefs',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    featureKey: text('feature_key').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    position: integer('position').notNull().default(0),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.featureKey] }),
    index('idx_user_page_prefs_user').on(table.userId, table.position),
  ],
);

export const userAiSettings = pgTable('user_ai_settings', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull().default('openai'),
  model: text('model').notNull().default('gpt-6-luna'),
  apiKeyEncrypted: text('api_key_encrypted'),
  apiKeyLast4: text('api_key_last4'),
  updatedAt: text('updated_at').notNull(),
});

export const authLoginLogs = pgTable(
  'auth_login_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    username: text('username').notNull(),
    success: boolean('success').notNull(),
    failureReason: text('failure_reason'),
    ipAddress: text('ip_address').notNull().default(''),
    userAgent: text('user_agent').notNull().default(''),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('idx_auth_login_logs_created').on(table.createdAt),
    index('idx_auth_login_logs_user').on(table.userId, table.createdAt),
  ],
);

// ============================================================================
// 2. KANBAN
// ============================================================================

export const kanbanBoards = pgTable(
  'kanban_boards',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    icon: text('icon').notNull().default('kanban'),
    accentColor: text('accent_color'),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('idx_kanban_boards_user').on(table.userId, table.position)],
);

export const kanbanBoardColors = pgTable(
  'kanban_board_colors',
  {
    id: text('id').primaryKey(),
    boardId: text('board_id')
      .notNull()
      .references(() => kanbanBoards.id, { onDelete: 'cascade' }),
    name: text('name').notNull().default(''),
    color: text('color').notNull(),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_kanban_board_colors_board').on(table.boardId, table.position)],
);

export const kanbanColumns = pgTable(
  'kanban_columns',
  {
    id: text('id').primaryKey(),
    boardId: text('board_id')
      .notNull()
      .references(() => kanbanBoards.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    accent: text('accent').notNull().default('#6B7280'),
    position: integer('position').notNull().default(0),
    isDoneColumn: boolean('is_done_column').notNull().default(false),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_kanban_columns_board').on(table.boardId, table.position)],
);

export const kanbanCards = pgTable(
  'kanban_cards',
  {
    id: text('id').primaryKey(),
    boardId: text('board_id')
      .notNull()
      .references(() => kanbanBoards.id, { onDelete: 'cascade' }),
    columnId: text('column_id')
      .notNull()
      .references(() => kanbanColumns.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    priority: text('priority').notNull().default('medium'),
    dueDate: text('due_date'),
    colorId: text('color_id').references(() => kanbanBoardColors.id, { onDelete: 'set null' }),
    completedAt: text('completed_at'),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_kanban_cards_column').on(table.columnId, table.position),
    index('idx_kanban_cards_board').on(table.boardId),
  ],
);

export const kanbanCardSubtasks = pgTable(
  'kanban_card_subtasks',
  {
    id: text('id').primaryKey(),
    cardId: text('card_id')
      .notNull()
      .references(() => kanbanCards.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    isDone: boolean('is_done').notNull().default(false),
    position: integer('position').notNull().default(0),
  },
  (table) => [index('idx_kanban_subtasks_card').on(table.cardId, table.position)],
);

// ============================================================================
// 3. TODOS
// ============================================================================

export const todoLists = pgTable(
  'todo_lists',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    icon: text('icon').notNull().default('list'),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_todo_lists_user').on(table.userId, table.position)],
);

export const todos = pgTable(
  'todos',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    listId: text('list_id').references(() => todoLists.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    notes: text('notes').notNull().default(''),
    isDone: boolean('is_done').notNull().default(false),
    isPinned: boolean('is_pinned').notNull().default(false),
    isArchived: boolean('is_archived').notNull().default(false),
    color: text('color').notNull().default('default'),
    priority: text('priority').notNull().default('medium'),
    dueDate: text('due_date'),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_todos_user_list').on(table.userId, table.listId, table.isDone, table.position),
    index('idx_todos_due_date').on(table.userId, table.dueDate),
    index('idx_todos_user_pin_arch').on(table.userId, table.isArchived, table.isPinned, table.updatedAt),
  ],
);

// ============================================================================
// 4. HABITS
// ============================================================================

export const habits = pgTable(
  'habits',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    color: text('color').notNull().default('#3B82F6'),
    icon: text('icon').notNull().default('checkCircle'),
    targetPerWeek: integer('target_per_week').notNull().default(7),
    targetPerDay: integer('target_per_day').notNull().default(1),
    position: integer('position').notNull().default(0),
    archived: boolean('archived').notNull().default(false),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('idx_habits_user_pos').on(table.userId, table.archived, table.position)],
);

export const habitLogs = pgTable(
  'habit_logs',
  {
    id: text('id').primaryKey(),
    habitId: text('habit_id')
      .notNull()
      .references(() => habits.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    dateKey: text('date_key').notNull(),
    count: integer('count').notNull().default(1),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_habit_logs_habit_date').on(table.habitId, table.dateKey),
    index('idx_habit_logs_user_date').on(table.userId, table.dateKey),
  ],
);

// ============================================================================
// 5. FOCUS
// ============================================================================

export const focusSettings = pgTable('focus_settings', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  focusMinutes: integer('focus_minutes').notNull().default(25),
  shortBreakMinutes: integer('short_break_minutes').notNull().default(5),
  longBreakMinutes: integer('long_break_minutes').notNull().default(15),
  dailyGoalMinutes: integer('daily_goal_minutes').notNull().default(100),
  soundEnabled: boolean('sound_enabled').notNull().default(true),
  autoStartBreaks: boolean('auto_start_breaks').notNull().default(false),
  updatedAt: text('updated_at').notNull(),
});

export const focusSessions = pgTable(
  'focus_sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    mode: text('mode').notNull().default('focus'),
    durationSeconds: integer('duration_seconds').notNull(),
    elapsedSeconds: integer('elapsed_seconds').notNull(),
    completed: boolean('completed').notNull().default(false),
    linkedType: text('linked_type'),
    linkedId: text('linked_id'),
    linkedTitle: text('linked_title').notNull().default(''),
    startedAt: text('started_at').notNull(),
    endedAt: text('ended_at').notNull(),
  },
  (table) => [
    index('idx_focus_sessions_user_date').on(table.userId, table.endedAt),
    index('idx_focus_sessions_user_mode_date').on(table.userId, table.mode, table.endedAt),
  ],
);

// ============================================================================
// 6. NOTES
// ============================================================================

export const notePages = pgTable(
  'note_pages',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    parentId: text('parent_id'),
    title: text('title').notNull().default(''),
    icon: text('icon').notNull().default('notes'),
    isFavorite: boolean('is_favorite').notNull().default(false),
    coverColor: text('cover_color'),
    fullWidth: boolean('full_width').notNull().default(false),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    /** Rich text (ProseMirror JSON). Null until a legacy block page is saved in the new editor. */
    content: jsonb('content').$type<DocNode>(),
    contentText: text('content_text').notNull().default(''),
    revision: integer('revision').notNull().default(0),
    deletedAt: text('deleted_at'),
  },
  (table) => [index('idx_note_pages_user_parent').on(table.userId, table.parentId, table.position)],
);

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

/** Page covers and icons of pages, boards, lists and habits uploaded by the user, already reduced by the app. */
export const noteImages = pgTable(
  'note_images',
  {
    /** Random and long: the image is served to anyone who knows it, <img> cannot send a token. */
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    data: bytea('data').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_note_images_user').on(table.userId, table.createdAt)],
);

export const noteBlocks = pgTable(
  'note_blocks',
  {
    id: text('id').primaryKey(),
    pageId: text('page_id')
      .notNull()
      .references(() => notePages.id, { onDelete: 'cascade' }),
    type: text('type').notNull().default('paragraph'),
    content: text('content').notNull().default(''),
    checked: boolean('checked').notNull().default(false),
    collapsed: boolean('collapsed').notNull().default(false),
    toggleBody: text('toggle_body').notNull().default(''),
    indentLevel: integer('indent_level').notNull().default(0),
    blockColor: text('block_color'),
    linkedPageId: text('linked_page_id').references(() => notePages.id, { onDelete: 'cascade' }),
    position: integer('position').notNull().default(0),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('idx_note_blocks_page').on(table.pageId, table.position)],
);

// ============================================================================
// 7. LANGUAGE LAB
// ============================================================================

export const languages = pgTable(
  'languages',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    nativeLang: text('native_lang').notNull().default('ru'),
    isDefault: boolean('is_default').notNull().default(false),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_languages_user').on(table.userId, table.position)],
);

export const vocabWords = pgTable(
  'vocab_words',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    languageId: text('language_id')
      .notNull()
      .references(() => languages.id, { onDelete: 'cascade' }),
    term: text('term').notNull(),
    reading: text('reading').notNull().default(''),
    partOfSpeech: text('part_of_speech').notNull().default(''),
    translation: text('translation').notNull().default(''),
    explanation: text('explanation').notNull().default(''),
    status: text('status').notNull().default('new'),
    reviewCount: integer('review_count').notNull().default(0),
    nextReviewAt: text('next_review_at'),
    intervalDays: doublePrecision('interval_days').notNull().default(0),
    easeFactor: doublePrecision('ease_factor').notNull().default(2.5),
    lastReviewedAt: text('last_reviewed_at'),
    aiPayloadJson: text('ai_payload_json'),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_vocab_words_lang_status').on(
      table.userId,
      table.languageId,
      table.status,
      table.position,
    ),
  ],
);

export const vocabExamples = pgTable(
  'vocab_examples',
  {
    id: text('id').primaryKey(),
    wordId: text('word_id')
      .notNull()
      .references(() => vocabWords.id, { onDelete: 'cascade' }),
    sentence: text('sentence').notNull(),
    translation: text('translation').notNull().default(''),
    note: text('note').notNull().default(''),
    source: text('source').notNull().default('manual'),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_vocab_examples_word').on(table.wordId, table.position)],
);

export const analyzedSentences = pgTable(
  'analyzed_sentences',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    languageId: text('language_id')
      .notNull()
      .references(() => languages.id, { onDelete: 'cascade' }),
    originalText: text('original_text').notNull(),
    translation: text('translation').notNull().default(''),
    grammarSummary: text('grammar_summary').notNull().default(''),
    rulesJson: text('rules_json').notNull().default('[]'),
    tokensJson: text('tokens_json').notNull().default('[]'),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_analyzed_sentences_lang').on(table.userId, table.languageId, table.position)],
);

export const sentenceWordLinks = pgTable(
  'sentence_word_links',
  {
    id: text('id').primaryKey(),
    sentenceId: text('sentence_id')
      .notNull()
      .references(() => analyzedSentences.id, { onDelete: 'cascade' }),
    wordId: text('word_id')
      .notNull()
      .references(() => vocabWords.id, { onDelete: 'cascade' }),
    surfaceForm: text('surface_form').notNull(),
  },
  (table) => [index('idx_sentence_word_links_sentence').on(table.sentenceId)],
);

export const languageLessonProgress = pgTable(
  'language_lesson_progress',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    languageId: text('language_id')
      .notNull()
      .references(() => languages.id, { onDelete: 'cascade' }),
    lessonKey: text('lesson_key').notNull(),
    status: text('status').notNull().default('not_started'),
    practiceScore: integer('practice_score').notNull().default(0),
    completedAt: text('completed_at'),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_language_lesson_progress').on(
      table.userId,
      table.languageId,
      table.lessonKey,
    ),
  ],
);

export const languageUserPrefs = pgTable('language_user_prefs', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  enabledTabsJson: text('enabled_tabs_json')
    .notNull()
    .default('["studio","cheatsheet","board","sentences"]'),
  updatedAt: text('updated_at').notNull(),
});

export const languageGrammarRules = pgTable(
  'language_grammar_rules',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    languageId: text('language_id')
      .notNull()
      .references(() => languages.id, { onDelete: 'cascade' }),
    ruleKey: text('rule_key').notNull(),
    level: text('level').notNull().default('A1'),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    explanation: text('explanation').notNull().default(''),
    formula: text('formula').notNull().default(''),
    examplesJson: text('examples_json').notNull().default('[]'),
    occurrences: integer('occurrences').notNull().default(1),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_language_grammar_rule').on(table.userId, table.languageId, table.ruleKey),
    index('idx_language_grammar_rules_lang').on(table.userId, table.languageId, table.level),
  ],
);

// ============================================================================
// 8. DYNAMIC ROADMAPS (GOAL TREE)
// ============================================================================

export const roadmaps = pgTable(
  'roadmaps',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    startValue: text('start_value').notNull().default(''),
    targetValue: text('target_value').notNull().default(''),
    currentValue: text('current_value').notNull().default(''),
    accentColor: text('accent_color').notNull().default('#10B981'),
    layoutDirection: text('layout_direction').notNull().default('vertical'),
    aiAssistEnabled: boolean('ai_assist_enabled').notNull().default(true),
    catalogAssistEnabled: boolean('catalog_assist_enabled').notNull().default(true),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('idx_roadmaps_user').on(table.userId, table.position)],
);

export const roadmapNodes = pgTable(
  'roadmap_nodes',
  {
    id: text('id').primaryKey(),
    roadmapId: text('roadmap_id')
      .notNull()
      .references(() => roadmaps.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    parentId: text('parent_id'),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    nodeType: text('node_type').notNull().default('step'),
    status: text('status').notNull().default('todo'),
    milestoneLabel: text('milestone_label').notNull().default(''),
    achievedAt: text('achieved_at'),
    color: text('color'),
    collapsed: boolean('collapsed').notNull().default(false),
    source: text('source').notNull().default('manual'),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_roadmap_nodes_roadmap').on(table.roadmapId, table.parentId, table.position),
    index('idx_roadmap_nodes_user').on(table.userId),
  ],
);

// ============================================================================
// 9. CALENDAR EVENTS & BLOCKERS
// ============================================================================

export const calendarEvents = pgTable(
  'calendar_events',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    eventType: text('event_type').notNull().default('event'),
    dateKey: text('date_key').notNull(),
    startMinute: integer('start_minute').notNull().default(540),
    endMinute: integer('end_minute').notNull().default(600),
    isAllDay: boolean('is_all_day').notNull().default(false),
    color: text('color').notNull().default('#38BDF8'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_calendar_events_user_date').on(table.userId, table.dateKey, table.startMinute),
  ],
);

// ============================================================================
// 10. CINEMA / WATCH TOGETHER ROOMS
// ============================================================================

export const cinemaRooms = pgTable(
  'cinema_rooms',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull().unique(),
    inviteKey: text('invite_key').notNull(),
    hostUserId: text('host_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull().default(''),
    sourceType: text('source_type').notNull().default('none'),
    sourceUrl: text('source_url').notNull().default(''),
    allowGuestControl: boolean('allow_guest_control').notNull().default(true),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_cinema_rooms_host').on(table.hostUserId, table.isActive, table.updatedAt),
  ],
);

// ============================================================================
// 11. YEARLY GLOBAL PLANS & GOALS
// ============================================================================

export const yearlyPlans = pgTable(
  'yearly_plans',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    year: integer('year').notNull(),
    theme: text('theme').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [uniqueIndex('uq_yearly_plans_user_year').on(table.userId, table.year)],
);

export const yearlyGoals = pgTable(
  'yearly_goals',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    year: integer('year').notNull(),
    title: text('title').notNull(),
    type: text('type').notNull().default('counter'),
    currentValue: integer('current_value').notNull().default(0),
    targetValue: integer('target_value').notNull().default(1),
    unit: text('unit').notNull().default(''),
    milestonesJson: text('milestones_json').notNull().default('[]'),
    done: boolean('done').notNull().default(false),
    linkedModule: text('linked_module'),
    linkedRefId: text('linked_ref_id'),
    linkedLabel: text('linked_label').notNull().default(''),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('idx_yearly_goals_user_year').on(table.userId, table.year, table.position)],
);

export const yearlyAntiGoals = pgTable(
  'yearly_anti_goals',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    year: integer('year').notNull(),
    rule: text('rule').notNull(),
    startedAt: text('started_at').notNull(),
    bestStreakDays: integer('best_streak_days').notNull().default(0),
    slipCount: integer('slip_count').notNull().default(0),
    position: integer('position').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_yearly_anti_goals_user_year').on(table.userId, table.year, table.position),
  ],
);

export const yearlyCheckins = pgTable(
  'yearly_checkins',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    year: integer('year').notNull(),
    weekNumber: integer('week_number').notNull(),
    dateRange: text('date_range').notNull().default(''),
    rating: integer('rating').notNull().default(4),
    win: text('win').notNull().default(''),
    adjustment: text('adjustment').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('uq_yearly_checkins_user_year_week').on(
      table.userId,
      table.year,
      table.weekNumber,
    ),
  ],
);

