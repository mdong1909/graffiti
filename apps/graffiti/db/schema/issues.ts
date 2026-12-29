import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { sql } from "drizzle-orm";
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import { issueStatusEnum } from "./enums";
import { estates } from "./estates";
import { categories, files } from "./files";
import { projects } from "./projects";
import { tenders } from "./tenders";
import { vendors } from "./vendors";

/** Something the estate has to follow up. Nobody can delete one, so numbers have no gaps and are never used twice. */
export const issues = pgTable(
  "Issue",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("issue")),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // Counts up for each estate, so people can say "Issue 42".
    number: integer().notNull(),
    title: text().notNull(),
    description: text().notNull().default(""),
    status: issueStatusEnum().notNull().default("TODO"),
    ownerId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    dueOn: date({ mode: "string" }),
    // Null when a schedule opened it.
    createdById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    // The last news of its progress, or when it was opened. Seven days after it, the issue has gone quiet.
    lastUpdateAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    // When the feed last said that it has gone quiet.
    quietReportedAt: timestamp({ precision: 3, mode: "date" }),
    closedAt: timestamp({ precision: 3, mode: "date" }),
    // Null while it's open, and when no person closed it.
    closedById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    // Every vendor on it sees the issue. Null when it's in none.
    projectId: text(),
  },
  (t) => [
    foreignKey({
      name: "Issue_project_fkey",
      columns: [t.projectId, t.estateId],
      foreignColumns: [projects.id, projects.estateId],
    }).onUpdate("cascade"),
    uniqueIndex("Issue_estateId_number_key").on(t.estateId, t.number),
    index("Issue_projectId_idx").on(t.projectId),
    index("Issue_ownerId_idx").on(t.ownerId),
  ],
);

/** Someone besides its owner who wants to hear about an issue. */
export const issueFollowers = pgTable(
  "IssueFollower",
  {
    issueId: text()
      .notNull()
      .references(() => issues.id, { onDelete: "cascade", onUpdate: "cascade" }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.issueId, t.userId] })],
);

/** When each person last opened an issue. An issue with later news is unread to them. */
export const issueReads = pgTable(
  "IssueRead",
  {
    issueId: text()
      .notNull()
      .references(() => issues.id, { onDelete: "cascade", onUpdate: "cascade" }),
    userId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    readAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.issueId, t.userId] })],
);

/** What someone said about an issue. Its words are in `issueCommentTexts`, and only the last ones are shown to everyone. */
export const issueComments = pgTable(
  "IssueComment",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("issue_comment")),
    issueId: text()
      .notNull()
      .references(() => issues.id, { onDelete: "cascade", onUpdate: "cascade" }),
    authorId: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    editedAt: timestamp({ precision: 3, mode: "date" }),
    deletedAt: timestamp({ precision: 3, mode: "date" }),
    deletedById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    // When an admin removed its words for good.
    erasedAt: timestamp({ precision: 3, mode: "date" }),
    erasedById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
  },
  (t) => [index("IssueComment_issueId_createdAt_idx").on(t.issueId, t.createdAt)],
);

/** Each text a comment has had, so an edit doesn't hide what it said from an admin. */
export const issueCommentTexts = pgTable(
  "IssueCommentText",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("issue_comment_text")),
    commentId: text()
      .notNull()
      .references(() => issueComments.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // Empty once it's erased, and for a comment that is only files.
    text: text().notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  },
  (t) => [index("IssueCommentText_commentId_createdAt_idx").on(t.commentId, t.createdAt)],
);

export const issueCategories = pgTable(
  "IssueCategory",
  {
    issueId: text()
      .notNull()
      .references(() => issues.id, { onDelete: "cascade", onUpdate: "cascade" }),
    categoryId: text()
      .notNull()
      .references(() => categories.id, { onDelete: "cascade", onUpdate: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.categoryId] }),
    index("IssueCategory_categoryId_idx").on(t.categoryId),
  ],
);

/** Text on an issue that names another by its number, as `#42`: a comment, or its description. */
export const issueReferences = pgTable(
  "IssueReference",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("issue_reference")),
    issueId: text()
      .notNull()
      .references(() => issues.id, { onDelete: "cascade", onUpdate: "cascade" }),
    mentionedId: text()
      .notNull()
      .references(() => issues.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // Null when it's the description.
    commentId: text().references(() => issueComments.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),
  },
  (t) => [
    index("IssueReference_issueId_idx").on(t.issueId),
    index("IssueReference_mentionedId_idx").on(t.mentionedId),
    index("IssueReference_commentId_idx").on(t.commentId),
  ],
);

/** A file an issue is about. The file stays in Files whatever happens here. */
export const issueFiles = pgTable(
  "IssueFile",
  {
    issueId: text()
      .notNull()
      .references(() => issues.id, { onDelete: "cascade", onUpdate: "cascade" }),
    fileId: text()
      .notNull()
      .references(() => files.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // The comment it came with.
    commentId: text().references(() => issueComments.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.fileId] }),
    index("IssueFile_fileId_idx").on(t.fileId),
  ],
);

/** A tender an issue follows. Its contracts are in `issueFiles`, with its other files. */
export const issueTenders = pgTable(
  "IssueTender",
  {
    issueId: text()
      .notNull()
      .references(() => issues.id, { onDelete: "cascade", onUpdate: "cascade" }),
    tenderId: text()
      .notNull()
      .references(() => tenders.id, { onDelete: "cascade", onUpdate: "cascade" }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.tenderId] }),
    index("IssueTender_tenderId_idx").on(t.tenderId),
  ],
);

/** A company involved in an issue, because someone said so. Its contractors see the issue only while it's shared. */
export const issueVendors = pgTable(
  "IssueVendor",
  {
    issueId: text()
      .notNull()
      .references(() => issues.id, { onDelete: "cascade", onUpdate: "cascade" }),
    vendorId: text()
      .notNull()
      .references(() => vendors.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull(),
    // Null while it is only named.
    sharedAt: timestamp({ precision: 3, mode: "date" }),
    sharedById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    // When that last ended, kept so the issue can be offered again. Null while it's shared.
    unsharedAt: timestamp({ precision: 3, mode: "date" }),
  },
  (t) => [
    check("IssueVendor_shared_check", sql`(${t.sharedAt} IS NULL) = (${t.sharedById} IS NULL)`),
    check("IssueVendor_unshared_check", sql`${t.unsharedAt} IS NULL OR ${t.sharedAt} IS NOT NULL`),
    primaryKey({ columns: [t.issueId, t.vendorId] }),
    index("IssueVendor_vendorId_idx").on(t.vendorId),
  ],
);
