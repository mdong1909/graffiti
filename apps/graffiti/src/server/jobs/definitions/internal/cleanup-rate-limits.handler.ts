import type { JobRunIO } from "@graffiti/server/jobs/_internal/job.ts";
import { sql } from "drizzle-orm";
import { DateTime } from "luxon";

import { db } from "../../../../../db/client";
import type { TCleanupRateLimitsJobDefinition } from "./cleanup-rate-limits";

const BATCH_SIZE = 10_000;

export const run = async ({ io }: { payload: TCleanupRateLimitsJobDefinition; io: JobRunIO }) => {
  const cutoff = DateTime.now().minus({ hours: 24 }).toJSDate();

  let totalDeleted = 0;
  let deleted: number;
  let batch = 0;

  do {
    batch += 1;

    // Postgres doesn't support DELETE with LIMIT, so batch by ctid
    // to avoid long-running transactions that could lock the table.
    deleted = await io.runTask(`delete-batch-${batch}`, async () => {
      const result = await db.execute(sql`
      DELETE FROM "RateLimit"
      WHERE ctid IN (
        SELECT ctid FROM "RateLimit"
        WHERE "createdAt" < ${cutoff}
        LIMIT ${BATCH_SIZE}
      )
    `);

      return result.rowCount ?? 0;
    });

    totalDeleted += deleted;
  } while (deleted >= BATCH_SIZE);

  if (totalDeleted > 0) {
    io.logger.info(`Cleaned up ${totalDeleted} expired rate limit entries`);
  } else {
    io.logger.info("No expired rate limit entries to clean up");
  }
};
