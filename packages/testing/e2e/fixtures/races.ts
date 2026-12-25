import { db } from "@db/client";
import { sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";

import { expect } from "./test";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Starts `request` while another transaction holds what `lock` selects, makes `change` once the request is waiting for
 * it, and commits: the request has read the old state and gets the lock on the new one.
 */
export const requestWhileHeld = async <T>(
  lock: SQL,
  request: () => Promise<T>,
  change: (tx: Tx) => Promise<void>,
) => {
  const { waiting } = await db.transaction(async (tx) => {
    await tx.execute(lock);

    const { rows: own } = await tx.execute<{ pid: number }>(sql`SELECT pg_backend_pid() AS "pid"`);
    // In an object, so that returning it doesn't wait for the answer before the commit.
    const pending = { waiting: request() };

    await expect
      .poll(async () => {
        const { rows } = await db.execute(
          sql`SELECT 1 FROM pg_stat_activity WHERE ${own[0].pid} = ANY(pg_blocking_pids(pid))`,
        );

        return rows.length;
      })
      .toBeGreaterThan(0);

    await change(tx);

    return pending;
  });

  return await waiting;
};
