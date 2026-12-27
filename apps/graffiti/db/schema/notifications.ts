import { index, integer, jsonb, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import { estates } from "./estates";

/** What the bell tells one person: something that happened to what they're involved in. */
export const notifications = pgTable(
  "Notification",
  {
    id: serial().primaryKey(),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // Who is told.
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // The tool, then what happened: "issues.commented" (`src/tools/notifications.ts`).
    kind: text().notNull(),
    // Null for someone without an account, and for the app itself, which has no name either.
    actorId: integer(),
    actorName: text(),
    // Not a foreign key, as in `events`.
    thingId: text().notNull(),
    // The comment or reaction it's about, to take it back with it.
    sourceId: text(),
    data: jsonb().notNull(),
    // It shows from then on. A tender's closing is written ahead of time.
    at: timestamp({ precision: 3, mode: "date" }).notNull(),
    readAt: timestamp({ precision: 3, mode: "date" }),
  },
  (t) => [
    index("Notification_userId_at_idx").on(t.userId, t.at),
    index("Notification_sourceId_idx").on(t.sourceId),
  ],
);
