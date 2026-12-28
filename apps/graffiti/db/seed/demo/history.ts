import { sql } from "drizzle-orm";

import { db } from "../../client";
import { runDailyJobs } from "./daily-jobs";

/**
 * Moves everything written so far `days` into the past, as if that many days went by, then does what the app does by
 * itself each day. The app writes the time it is, and its triggers refuse a bid or an event with another one, so a
 * seed that wants a history writes it a day at a time, oldest first, and calls this in between.
 */
export const letDaysPass = async (days: number) => {
  await db.transaction(async (tx) => {
    // Leaves out the triggers that keep events, bids and tenders from ever being changed.
    await tx.execute(sql`set local session_replication_role = replica`);

    const { rows } = await tx.execute<{ table: string; columns: Array<string> }>(sql`
      select c.table_name as "table", json_agg(c.column_name) as "columns"
      from information_schema.columns c
      join information_schema.tables t using (table_schema, table_name)
      where c.table_schema = 'public'
        and t.table_type = 'BASE TABLE'
        and (c.data_type like 'timestamp%' or c.data_type = 'date')
        and c.is_generated = 'NEVER'
      group by c.table_name
    `);

    for (const { table, columns } of rows) {
      const moved = columns.map(
        (column) =>
          sql`${sql.identifier(column)} = ${sql.identifier(column)} - make_interval(days => ${days})`,
      );

      await tx.execute(sql`update ${sql.identifier(table)} set ${sql.join(moved, sql`, `)}`);
    }

    // A post's key ends with the day it is about, unless it is an issue's.
    await tx.execute(sql`
      update "FeedPost"
      set "key" = left("key", -10) || to_char(right("key", 10)::date - ${days}::int, 'YYYY-MM-DD')
      where "key" ~ ':\\d{4}-\\d{2}-\\d{2}$'
    `);
  });

  await runDailyJobs();
};

/** The day `days` from today, as `YYYY-MM-DD`. A minus is in the past. */
export const dayFromToday = (days: number) => timeFromNow(days).toISOString().slice(0, 10);

export const timeFromNow = (days: number) => new Date(Date.now() + days * DAY_MS);

const DAY_MS = 24 * 60 * 60 * 1000;
