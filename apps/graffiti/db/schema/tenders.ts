import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { sql } from "drizzle-orm";
import { index, integer, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

import type { AcraStatus } from "../../src/tools/tenders/company";
import { users } from "./auth-tables";
import { estates } from "./estates";
import { vendors } from "./vendors";

/**
 * Work the estate asks vendors to bid for. Triggers in the migration refuse any change to a tender, so its deadline
 * can't move, and any change to a bid once that deadline has passed, whatever the code asks for.
 */
export const tenders = pgTable(
  "Tender",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("tender")),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    createdById: integer()
      .notNull()
      .references(() => users.id, { onDelete: "restrict", onUpdate: "cascade" }),
    title: text().notNull(),
    description: text().notNull(),
    // With a time zone, since the database compares it with its own clock.
    closesAt: timestamp({ precision: 3, mode: "date", withTimezone: true }).notNull(),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [index("Tender_estateId_closesAt_idx").on(t.estateId, t.closesAt)],
);

/** One vendor asked to bid. Its email never changes, or a new link could hand a sealed bid to someone else. */
export const tenderInvites = pgTable(
  "TenderInvite",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("tender_invite")),
    tenderId: text()
      .notNull()
      .references(() => tenders.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // Null only for one invited while vendors were being added.
    // The app refuses to delete a vendor that was invited, so this is only for a whole team going.
    vendorId: text().references(() => vendors.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    // As it was sent, whatever the vendor is called later.
    vendorName: text().notNull(),
    email: text().notNull(),
    // The link itself is only ever in the email: whoever has it can open the bid.
    tokenHash: text().notNull(),
    // Null until an email with the link has gone out.
    sentAt: timestamp({ precision: 3, mode: "date" }),
    // When the vendor said they won't bid. Null again once they send a bid after all.
    declinedAt: timestamp({ precision: 3, mode: "date" }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    index("TenderInvite_vendorId_idx").on(t.vendorId),
    uniqueIndex("TenderInvite_tokenHash_key").on(t.tokenHash),
    uniqueIndex("TenderInvite_tenderId_email_key").on(t.tenderId, sql`lower(${t.email})`),
  ],
);

/** A vendor's bid: the last PDF they sent before the tender closed. */
export const tenderBids = pgTable(
  "TenderBid",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("tender_bid")),
    inviteId: text()
      .notNull()
      .references(() => tenderInvites.id, { onDelete: "cascade", onUpdate: "cascade" }),
    // The R2 object key. The object is encrypted.
    storageKey: text().notNull(),
    fileName: text().notNull(),
    size: integer().notNull(),
    // Of the PDF as it was sent, in hex. Null for a bid sent before receipts were.
    sha256: text(),
    // Null for a bid sent before it was asked for.
    uen: text(),
    // What ACRA's register said when the bid was sent. The status is null when the register couldn't be asked.
    acraName: text(),
    acraStatus: text().$type<AcraStatus>(),
    submittedAt: timestamp({ precision: 3, mode: "date", withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("TenderBid_inviteId_key").on(t.inviteId)],
);
