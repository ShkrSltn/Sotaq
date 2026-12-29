import 'dotenv/config';

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { serve } from '@hono/node-server';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { compress } from 'hono/compress';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';

import { db, sql } from './db/index.js';
import { ensureInitialAdmin } from './lib/bootstrap-admin.js';
import { assertJwtSecretValid } from './lib/jwt.js';
import { adminRouter } from './routes/admin.js';
import { aiRouter } from './routes/ai.js';
import { authRouter } from './routes/auth.js';
import { calendarRouter } from './routes/calendar.js';
import { cinemaRouter } from './routes/cinema.js';
import { focusRouter } from './routes/focus.js';
import { goalsRouter } from './routes/goals.js';
import { habitsRouter } from './routes/habits.js';
import { homeRouter } from './routes/home.js';
import { kanbanRouter } from './routes/kanban.js';
import { languageRouter } from './routes/language.js';
import { noteImagesRouter } from './routes/note-images.js';
import { notesRouter } from './routes/notes.js';
import { roadmapsRouter } from './routes/roadmaps.js';
import { todosRouter } from './routes/todos.js';
import { apiError } from './i18n/index.js';
import { attachCinemaWebSocket } from './ws/cinema-hub.js';

const app = new Hono();

const corsOrigin = process.env.CORS_ORIGIN ?? '*';

app.use('*', logger());
app.use('*', compress());
// A route may set its own value: images are shown by the app from another origin
app.use('*', secureHeaders({ overwrite: false }));
app.use(
  '/api/*',
  bodyLimit({
    maxSize: 2 * 1024 * 1024, // 2 MB
    onError: (c) => apiError(c, 'Слишком большой размер запроса (максимум 2 МБ)', 413),
  }),
);
app.use(
  '/api/*',
  cors({
    origin: corsOrigin === '*' ? '*' : corsOrigin.split(',').map((s) => s.trim()),
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'Accept-Language'],
    maxAge: 86400,
  }),
);

app.get('/api/v1/health', async (c) => {
  try {
    await sql`SELECT 1`;
    return c.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  } catch {
    return c.json({ status: 'error', database: 'disconnected' }, 503);
  }
});

app.route('/api/v1/auth', authRouter);
app.route('/api/v1/admin', adminRouter);
app.route('/api/v1/ai', aiRouter);
app.route('/api/v1/home', homeRouter);
app.route('/api/v1/calendar', calendarRouter);
app.route('/api/v1/todos', todosRouter);
app.route('/api/v1/kanban', kanbanRouter);
app.route('/api/v1/habits', habitsRouter);
app.route('/api/v1/focus', focusRouter);
app.route('/api/v1/notes', notesRouter);
app.route('/api/v1/note-images', noteImagesRouter);
app.route('/api/v1/language', languageRouter);
app.route('/api/v1/roadmaps', roadmapsRouter);
app.route('/api/v1/goals', goalsRouter);
app.route('/api/v1/cinema', cinemaRouter);

app.onError((err, c) => {
  console.error('[Sotaq API Error]', err);
  return apiError(c, 'Внутренняя ошибка сервера', 500);
});

const port = Number(process.env.PORT ?? 4000);
const migrationsFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../drizzle',
);

async function main() {
  assertJwtSecretValid();
  if (process.env.NODE_ENV === 'production' && corsOrigin === '*') {
    console.warn(
      '[Sotaq Security] CORS_ORIGIN is set to "*" in production. Set CORS_ORIGIN to your exact frontend domain(s) in Railway Variables.',
    );
  }
  await migrate(db, { migrationsFolder });
  await ensureInitialAdmin();
  const server = serve({ fetch: app.fetch, port }, (info) => {
    console.log(`Sotaq API listening on http://localhost:${info.port}`);
  });
  attachCinemaWebSocket(server);
}

main().catch((error) => {
  console.error('[Sotaq API] failed to start', error);
  process.exit(1);
});
