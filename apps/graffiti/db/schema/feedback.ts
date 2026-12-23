import type {
  FeedbackKind,
  FeedbackReport,
  FeedbackContext,
} from "@graffiti/shared/feedback/feedback.ts";
import type { FeedbackFileType } from "@graffiti/shared/feedback/files.ts";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { users } from "./auth-tables";

/** What people sent with the header's Feedback button. */
export const feedback = pgTable(
  "Feedback",
  {
    // Six characters the composer picks, so sending again after a lost answer stores it once.
    id: text().primaryKey(),
    kind: text().$type<FeedbackKind>().notNull(),
    message: text().notNull(),
    // Null when the sender took it off.
    page: jsonb().$type<FeedbackReport["page"]>(),
    section: jsonb().$type<FeedbackReport["section"]>(),
    context: jsonb().$type<FeedbackContext>().notNull(),
    senderId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
    // Set once any of its files have been deleted for age.
    filesDeletedAt: timestamp({ precision: 3, mode: "date" }),
  },
  (t) => [
    index("Feedback_createdAt_idx").on(t.createdAt),
    index("Feedback_senderId_idx").on(t.senderId),
  ],
);

export const feedbackFiles = pgTable(
  "FeedbackFile",
  {
    id: serial().primaryKey(),
    feedbackId: text()
      .notNull()
      .references(() => feedback.id, { onDelete: "cascade", onUpdate: "cascade" }),
    storageKey: text().notNull(),
    name: text().notNull(),
    // Read from the file's bytes, never the type the browser claimed.
    type: text().$type<FeedbackFileType>().notNull(),
    size: integer().notNull(),
    isScreenshot: boolean().notNull().default(false),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    index("FeedbackFile_feedbackId_idx").on(t.feedbackId),
    index("FeedbackFile_createdAt_idx").on(t.createdAt),
  ],
);
