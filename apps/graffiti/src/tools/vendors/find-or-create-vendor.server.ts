import { SuggestionStatus } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq, isNull, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { vendorAliases, vendorContacts, vendors } from "../../../db/schema/index";

/** The team's vendor called `name`, or called that before, whatever the case. Made when there is none. */
export const findOrCreateVendor = async (tx: Tx, estateId: number, name: string) => {
  await lockVendorNames(tx, estateId);

  const typed = name.trim();
  const found = await findVendorByName(tx, estateId, typed);

  if (found) {
    return found.id;
  }

  const [{ id }] = await tx
    .insert(vendors)
    .values({
      estateId,
      name: typed,
      status: SuggestionStatus.APPROVED,
    })
    .returning({
      id: vendors.id,
    });

  return id;
};

/**
 * Lets one transaction at a time add, rename or merge a team's vendors: no index can keep a name from being both one
 * vendor's name and another's earlier one. Take it before locking what the vendor goes on, as a merge does.
 */
export const lockVendorNames = async (tx: Tx, estateId: number) => {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('vendor-names'), ${estateId})`);
};

export const findVendorByName = async (tx: Tx, estateId: number, name: string) => {
  const [named] = await tx
    .select({
      id: vendors.id,
      name: vendors.name,
    })
    .from(vendors)
    .where(
      and(eq(vendors.estateId, estateId), eq(sql`lower(${vendors.name})`, sql`lower(${name})`)),
    );

  if (named) {
    return named;
  }

  const [before] = await tx
    .select({
      id: vendors.id,
      name: vendors.name,
    })
    .from(vendorAliases)
    .innerJoin(vendors, eq(vendors.id, vendorAliases.vendorId))
    .where(
      and(
        eq(vendorAliases.estateId, estateId),
        eq(sql`lower(${vendorAliases.name})`, sql`lower(${name})`),
      ),
    );

  return before ?? null;
};

/** Keeps an email the estate reached a vendor at, unless it has it already. */
export const addVendorEmail = async (tx: Tx, vendorId: string, email: string) => {
  await tx
    .insert(vendorContacts)
    .values({
      vendorId,
      email,
    })
    .onConflictDoNothing();
};

/** The vendors there are to pick, from A to Z, each with the first email known for it. Archived ones are left out. */
export const findVendorChoices = async (estateId: number) => {
  const rows = await db
    .select({
      id: vendors.id,
      name: vendors.name,
      email: sql<string | null>`(
        SELECT c."email" FROM ${vendorContacts} c
        WHERE c."vendorId" = ${vendors.id} AND c."email" <> ''
        ORDER BY c."createdAt", c."id" LIMIT 1
      )`,
    })
    .from(vendors)
    .where(and(eq(vendors.estateId, estateId), isNull(vendors.archivedAt)))
    .orderBy(asc(sql`lower(${vendors.name})`));

  return rows;
};

export type VendorChoice = Awaited<ReturnType<typeof findVendorChoices>>[number];
