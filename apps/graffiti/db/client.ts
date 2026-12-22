import type { NodePgClient, NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as relations from "./relations";
import * as schema from "./schema/index";

const fullSchema = { ...schema, ...relations };

export type Db = NodePgDatabase<typeof fullSchema>;

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

let getConnection: (() => NodePgClient) | null = null;

const clientsByConnection = new WeakMap<NodePgClient, Db>();

let nodePool: Pool | null = null;

let nodeDb: Db | null = null;

/**
 * The Worker registers the connection `void/db` opened for the current request
 * (`apps/graffiti/src/server/setup.ts`). A Worker may not reuse a connection one request opened in
 * the next, so a pool held at module scope hangs the second request. Node callers (seeds, E2E
 * helpers, scripts) register nothing and get a pool.
 */
export const setDbConnectionProvider = (provider: () => NodePgClient) => {
  getConnection = provider;
};

const getWorkerDb = (connection: NodePgClient) => {
  let client = clientsByConnection.get(connection);

  if (!client) {
    client = drizzle(connection, {
      schema: fullSchema,
    });
    clientsByConnection.set(connection, client);
  }

  return client;
};

const getNodeDb = () => {
  if (!nodeDb) {
    nodePool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: Number(process.env.DATABASE_POOL_MAX) || undefined,
    });

    nodeDb = drizzle(nodePool, {
      schema: fullSchema,
    });
  }

  return nodeDb;
};

/** Ends the Node pool so a one-off script can exit. */
export const closeNodeDb = async () => {
  await nodePool?.end();
};

const resolveDb = () => (getConnection ? getWorkerDb(getConnection()) : getNodeDb());

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the proxy forwards every read, so its own target is never used
export const db = new Proxy({} as Db, {
  get: (_target, property: keyof Db) => {
    const target = resolveDb();
    const value: unknown = target[property];

    if (typeof value !== "function") {
      return value;
    }

    const bound: unknown = value.bind(target);

    return bound;
  },
});
