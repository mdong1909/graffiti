import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import * as relations from './relations';
import * as schema from './schema';

const databaseUrl = process.env.NEXT_PRIVATE_DATABASE_URL ?? process.env.DATABASE_URL;

const pool = new Pool({
  connectionString: databaseUrl,
  max: Number(process.env.NEXT_PRIVATE_DATABASE_POOL_MAX) || undefined,
});

export const db = drizzle(pool, {
  schema: { ...schema, ...relations },
});

export type Db = typeof db;

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
