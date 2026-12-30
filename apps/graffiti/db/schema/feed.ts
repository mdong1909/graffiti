import { generateDatabaseId } from "@graffiti/shared/id.ts";
import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import { estates } from "./estates";
import { events } from "./events";

/** Events that read as one post on home, such as the files one person uploaded together. It moves up with each event and comment. */
export const feedPosts = pgTable(
  "FeedPost",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("feed_post")),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // Which events belong to it (`src/tools/feed/post-key.ts`).
    key: text().notNull(),
    thingType: text().notNull(),
    // Null for a post about several things. Not a foreign key, as in `events`.
    thingId: text(),
    activeAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    // Who made it active last, so nobody's own doing is news to them. Null for someone without an account.
    activeById: integer(),
  },
  (t) => [
    uniqueIndex("FeedPost_estateId_key_key").on(t.estateId, t.key),
    index("FeedPost_estateId_activeAt_id_idx").on(t.estateId, t.activeAt, t.id),
  ],
);

export const feedPostEvents = pgTable(
  "FeedPostEvent",
  {
    eventId: integer()
      .primaryKey()
      .references(() => events.id, { onDelete: "cascade", onUpdate: "cascade" }),
    postId: text()
      .notNull()
      .references(() => feedPosts.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // What the post shows in place of the event's own data, when the event took in ones just before it.
    data: jsonb(),
  },
  (t) => [index("FeedPostEvent_postId_idx").on(t.postId)],
);

/** What someone wrote under a post. An issue's comments are in `issueComments` instead. */
export const feedComments = pgTable(
  "FeedComment",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("feed_comment")),
    postId: text()
      .notNull()
      .references(() => feedPosts.id, { onDelete: "cascade", onUpdate: "cascade" }),
    authorId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    text: text().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  },
  (t) => [index("FeedComment_postId_createdAt_idx").on(t.postId, t.createdAt)],
);

export const feedReactions = pgTable(
  "FeedReaction",
  {
    postId: text()
      .notNull()
      .references(() => feedPosts.id, { onDelete: "cascade", onUpdate: "cascade" }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    emoji: text().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.userId, t.emoji] })],
);

/** Reactions to the comments under a post, an issue's included. */
export const feedCommentReactions = pgTable(
  "FeedCommentReaction",
  {
    // One of `feedComments` or `issueComments`, so not a foreign key. `dropCommentReactions` deletes these with it.
    commentId: text().notNull(),
    postId: text()
      .notNull()
      .references(() => feedPosts.id, { onDelete: "cascade", onUpdate: "cascade" }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    emoji: text().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.commentId, t.userId, t.emoji] }),
    index("FeedCommentReaction_postId_idx").on(t.postId),
  ],
);

/** How far each person has read the feed. */
export const feedReads = pgTable(
  "FeedRead",
  {
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
    readAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.estateId, t.userId] })],
);
