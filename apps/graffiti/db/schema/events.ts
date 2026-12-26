import { index, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

import { teams } from "./teams";

/**
 * What happened across the estate, one row each. Nothing edits or deletes a row: a trigger in the migration refuses
 * both, except when the whole team goes.
 */
export const events = pgTable(
  "Event",
  {
    id: serial().primaryKey(),
    teamId: integer()
      .notNull()
      .references(() => teams.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // The tool, then what happened: "files.uploaded".
    kind: text().notNull(),
    // Null for someone without an account, and for the app itself, which has no name or email either.
    actorId: integer(),
    // Copied when written, so later changes to the account don't rewrite what happened.
    actorName: text(),
    actorEmail: text(),
    thingType: text().notNull(),
    // Not a foreign key: the event outlives what it's about.
    thingId: text().notNull(),
    data: jsonb().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    index("Event_teamId_createdAt_id_idx").on(t.teamId, t.createdAt, t.id),
    // Not `teamId` or `thingType` first: a thing's id is unique by itself, and not every query gives the others.
    index("Event_thingId_idx").on(t.thingId),
  ],
);
