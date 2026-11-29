import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import * as schema from './schema.js';

const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://sotaq:sotaq_dev_password@localhost:5433/sotaq';

export const sql = postgres(DATABASE_URL, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
});

export const db = drizzle(sql, { schema });
