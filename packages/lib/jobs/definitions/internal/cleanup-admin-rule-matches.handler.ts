import { db } from '@graffiti/db';
import { sql } from 'drizzle-orm';
import { DateTime } from 'luxon';

import { ADMIN_RULE_MATCH_RETENTION_DAYS } from '../../../constants/admin-rules';
import type { JobRunIO } from '../../client/_internal/job';
import type { TCleanupAdminRuleMatchesJobDefinition } from './cleanup-admin-rule-matches';

const BATCH_SIZE = 10_000;

export const run = async ({ io }: { payload: TCleanupAdminRuleMatchesJobDefinition; io: JobRunIO }) => {
  const cutoff = DateTime.now().minus({ days: ADMIN_RULE_MATCH_RETENTION_DAYS }).toJSDate();

  let totalDeleted = 0;
  let deleted: number;
  let batch = 0;

  do {
    batch += 1;

    // Postgres doesn't support DELETE with LIMIT, so batch by ctid
    // to avoid long-running transactions that could lock the table.
    deleted = await io.runTask(`delete-batch-${batch}`, async () => {
      const result = await db.execute(sql`
      DELETE FROM "AdminRuleMatch"
      WHERE ctid IN (
        SELECT ctid FROM "AdminRuleMatch"
        WHERE "createdAt" < ${cutoff}
        LIMIT ${BATCH_SIZE}
      )
    `);

      return result.rowCount ?? 0;
    });

    totalDeleted += deleted;
  } while (deleted >= BATCH_SIZE);

  if (totalDeleted > 0) {
    io.logger.info(`Cleaned up ${totalDeleted} expired admin rule matches`);
  } else {
    io.logger.info('No expired admin rule matches to clean up');
  }
};
