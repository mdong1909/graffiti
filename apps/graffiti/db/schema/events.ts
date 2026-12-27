import { index, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

import { estates } from "./estates";

/**
 * What happened across the estate, one row each. Nothing edits or deletes a row: a trigger in the migration refuses
 * both, except when the whole team goes.
 */
export const events = pgTable(
  "Event",
  {
    id: serial().primaryKey(),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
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
    index("Event_estateId_createdAt_id_idx").on(t.estateId, t.createdAt, t.id),
    // Not `estateId` or `thingType` first: a thing's id is unique by itself, and not every query gives the others.
    index("Event_thingId_idx").on(t.thingId),
  ],
);
