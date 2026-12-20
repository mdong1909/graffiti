import { Pool } from 'pg';

// Two Recipient indexes use `gin_trgm_ops`, so `drizzle-kit push` fails on a fresh database without this.
const run = async () => {
  const pool = new Pool({
    connectionString: process.env.NEXT_PRIVATE_DATABASE_URL,
  });

  await pool.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');

  await pool.end();
};

void run();
