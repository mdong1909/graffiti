import { generateDatabaseId } from "@graffiti/shared/id.ts";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { users } from "./auth-tables";
import { suggestionStatusEnum } from "./enums";
import { estates } from "./estates";
import { avatarImages } from "./users";

/** A company the estate has dealt with, or asked to bid. It has no account. */
export const vendors = pgTable(
  "Vendor",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("vendor")),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text().notNull(),
    // Its registration number with ACRA. Null until someone says.
    uen: text(),
    status: suggestionStatusEnum().notNull(),
    logoImageId: text().references(() => avatarImages.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),
    // The site a logo was last looked for on, whether or not it had one. Null until then.
    logoWebsite: text(),
    // Someone uploaded or removed it, so nothing looks for another.
    isLogoChosen: boolean().notNull().default(false),
    archivedAt: timestamp({ precision: 3, mode: "date" }),
    archivedById: integer().references(() => users.id, {
      onDelete: "restrict",
      onUpdate: "cascade",
    }),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("Vendor_estateId_name_key").on(t.estateId, sql`lower(${t.name})`),
    uniqueIndex("Vendor_estateId_uen_key").on(t.estateId, t.uen),
    check("Vendor_archived_check", sql`(${t.archivedAt} IS NULL) = (${t.archivedById} IS NULL)`),
  ],
);

/** A name a vendor had before it was renamed or merged, which still finds it. */
export const vendorAliases = pgTable(
  "VendorAlias",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    estateId: integer()
      .notNull()
      .references(() => estates.id, { onDelete: "cascade", onUpdate: "cascade" }),
    vendorId: text()
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text().notNull(),
  },
  (t) => [
    uniqueIndex("VendorAlias_estateId_name_key").on(t.estateId, sql`lower(${t.name})`),
    index("VendorAlias_vendorId_idx").on(t.vendorId),
  ],
);

/** Someone to reach at a vendor. Each part is empty when it isn't known. */
export const vendorContacts = pgTable(
  "VendorContact",
  {
    id: text()
      .primaryKey()
      .$defaultFn(() => generateDatabaseId("vendor_contact")),
    vendorId: text()
      .notNull()
      .references(() => vendors.id, { onDelete: "cascade", onUpdate: "cascade" }),
    name: text().notNull().default(""),
    role: text().notNull().default(""),
    email: text().notNull().default(""),
    phone: text().notNull().default(""),
    createdAt: timestamp({ precision: 3, mode: "date" }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("VendorContact_vendorId_email_key")
      .on(t.vendorId, sql`lower(${t.email})`)
      .where(sql`${t.email} <> ''`),
    index("VendorContact_vendorId_idx").on(t.vendorId),
    check(
      "VendorContact_known_check",
      sql`${t.name} <> '' OR ${t.email} <> '' OR ${t.phone} <> ''`,
    ),
  ],
);
