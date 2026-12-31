import { index, integer, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import { vendors } from "./vendors";

/** What the estate's own people say about a vendor on its page. Its contractors never see it. */
export const vendorComments = pgTable(
  "VendorComment",
  {
    // The browser picks it, so the comment it shows while saving is the one that's saved.
    id: text().primaryKey(),
    vendorId: text()
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // The comment a reply answers, and goes with. Null for a comment.
    parentId: text().references((): AnyPgColumn => vendorComments.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
    authorId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    text: text().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    editedAt: timestamp({ precision: 3, mode: "date" }),
  },
  (t) => [
    index("VendorComment_vendorId_createdAt_idx").on(t.vendorId, t.createdAt),
    index("VendorComment_parentId_idx").on(t.parentId),
  ],
);

export const vendorCommentReactions = pgTable(
  "VendorCommentReaction",
  {
    commentId: text()
      .notNull()
      .references(() => vendorComments.id, { onDelete: "cascade", onUpdate: "cascade" }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    emoji: text().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.commentId, t.userId, t.emoji] })],
);
