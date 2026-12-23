import { readFile } from "node:fs/promises";

import { PGlite } from "@electric-sql/pglite";
import { createPgConfig } from "@electric-sql/pglite/node-postgres";
import { Pool } from "pg";
import { inject } from "vite-plus/test";

import { setDbConnectionProvider } from "../client";
import { TEST_DB_EXTENSIONS } from "./test-db-extensions";

// Drizzle puts its result parsers in a query's `types`. `pg` ignores them when it prepares the statement, but PGlite's
// connection expects a list of parameter types there and throws, which leaves every later query waiting.
const createConnectionConfig = (pglite: PGlite) => {
  const config = createPgConfig(pglite);
  const parse = config.connection.parse.bind(config.connection);

  config.connection.parse = (query: { types?: unknown }) => {
    parse({ ...query, types: Array.isArray(query.types) ? query.types : [] });
  };

  return config;
};

/**
 * Points `db` at a new Postgres inside this process (PGlite), with the real migrations applied. Call it once per
 * test file, in `beforeAll`, and give each test its own seeded rows.
 *
 * It has one connection, so queries sent together run one after another: a test about two writers racing needs a
 * real Postgres and stays in `packages/testing/e2e`.
 */
export const createTestDb = async () => {
  const pglite = await PGlite.create({
    extensions: TEST_DB_EXTENSIONS,
    loadDataDir: new Blob([await readFile(inject("testDbSnapshotPath"))]),
  });

  // Every client of this pool would share PGlite's one session, so a second one would run inside the first one's
  // transaction. An idle client must stay, because closing it also closes the connection the next one would get.
  const pool = new Pool(
    Object.assign(createConnectionConfig(pglite), {
      max: 1,
      idleTimeoutMillis: 0,
    }),
  );

  setDbConnectionProvider(() => pool);

  return {
    dispose: async () => {
      await pool.end();
      await pglite.close();
    },
  };
};
