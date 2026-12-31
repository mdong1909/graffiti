import { index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import { estates } from "./estates";

/**
 * What a person's AI app asked for, for the estate's admins, and when it was last used. It never holds the question or
 * what was answered. A daily job deletes rows after 90 days.
 */
export const aiReads = pgTable(
  "AiRead",
  {
    id: serial().primaryKey(),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // Not a foreign key: the row outlives a disconnected app, whose name is kept for it.
    clientId: text().notNull(),
    appName: text().notNull(),
    tool: text().notNull(),
    // The file or issue that was opened, by its id. Null for a search or a list.
    thingType: text({ enum: ["file", "issue"] }),
    thingId: text(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    index("AiRead_estateId_createdAt_idx").on(t.estateId, t.createdAt),
    index("AiRead_userId_clientId_createdAt_idx").on(t.userId, t.clientId, t.createdAt),
    index("AiRead_createdAt_idx").on(t.createdAt),
  ],
);
