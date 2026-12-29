import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { and, asc, eq, inArray } from "drizzle-orm";
import { groupBy } from "remeda";

import { db } from "../../../db/client";
import {
  categories,
  vendorAliases,
  vendorCategories,
  vendorContacts,
  vendors,
} from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { getEstateTimeZone } from "../../server/team/get-estate-time-zone";
import type { Thing } from "../define-thing";
import { getDay } from "../files/file-status";
import { findBidUens } from "../tenders/find-vendor-tenders.server";
import { findVendorAccess } from "./find-vendor-access.server";
import { findVendorHistory } from "./find-vendor-history.server";
import { findLinkedVendorIds } from "./find-vendor-links.server";
import { formatVendorPath } from "./paths";

type FindVendorsOptions = {
  estateId: number;
  /** Who is asking. History they may not see in its own tool is left out. */
  viewer: {
    id: number;
    access: ActiveMembership;
  };
  /** Every one the team has, when left out. */
  ids?: ReadonlyArray<string>;
};

type VendorDetails = Omit<Vendor, "history" | "bidUen" | "canDelete" | "access">;

/** A team's vendors from A to Z, archived ones too, without what they were part of. */
export const findVendorDetails = async (
  estateId: number,
  ids?: ReadonlyArray<string>,
): Promise<Array<VendorDetails>> => {
  const isAsked = and(eq(vendors.estateId, estateId), ids && inArray(vendors.id, [...ids]));

  const [rows, aliases, contacts, inCategories, timeZone] = await Promise.all([
    db.select().from(vendors).where(isAsked),
    db
      .select({
        vendorId: vendorAliases.vendorId,
        name: vendorAliases.name,
      })
      .from(vendorAliases)
      .innerJoin(vendors, eq(vendors.id, vendorAliases.vendorId))
      .where(isAsked)
      .orderBy(asc(vendorAliases.name)),
    db
      .select({
        contact: vendorContacts,
      })
      .from(vendorContacts)
      .innerJoin(vendors, eq(vendors.id, vendorContacts.vendorId))
      .where(isAsked)
      .orderBy(asc(vendorContacts.createdAt), asc(vendorContacts.id)),
    db
      .select({
        vendorId: vendorCategories.vendorId,
        id: categories.id,
        name: categories.name,
      })
      .from(vendorCategories)
      .innerJoin(categories, eq(categories.id, vendorCategories.categoryId))
      .innerJoin(vendors, eq(vendors.id, vendorCategories.vendorId))
      .where(isAsked)
      .orderBy(asc(categories.name)),
    getEstateTimeZone(estateId),
  ]);

  const aliasesOf = groupBy(aliases, ({ vendorId }) => vendorId);
  const contactsOf = groupBy(contacts, ({ contact }) => contact.vendorId);
  const categoriesOf = groupBy(inCategories, ({ vendorId }) => vendorId);

  return rows
    .map((vendor) => ({
      id: vendor.id,
      name: vendor.name,
      uen: vendor.uen,
      logoImageId: vendor.logoImageId,
      aliases: (aliasesOf[vendor.id] ?? []).map(({ name }) => name),
      archivedOn: vendor.archivedAt && getDay(vendor.archivedAt, timeZone),
      categories: (categoriesOf[vendor.id] ?? []).map(({ id, name }) => ({ id, name })),
      contacts: (contactsOf[vendor.id] ?? []).map(
        ({ contact: { id, name, role, email, phone } }) => ({ id, name, role, email, phone }),
      ),
    }))
    .sort((one, other) => names.compare(one.name, other.name));
};

/** A team's vendors from A to Z, archived ones too, with what each was part of. */
export const findVendors = async ({
  estateId,
  viewer,
  ids,
}: FindVendorsOptions): Promise<Array<Vendor>> => {
  const [details, timeZone] = await Promise.all([
    findVendorDetails(estateId, ids),
    getEstateTimeZone(estateId),
  ]);

  const [history, linkedIds, bidUens, readAccess] = await Promise.all([
    findVendorHistory({ estateId, viewer, timeZone }),
    findLinkedVendorIds(
      db,
      details.map(({ id }) => id),
    ),
    hasPermission(viewer.access, "tenders.view") ? findBidUens(estateId) : new Map<string, never>(),
    hasPermission(viewer.access, "people.manage") ? findVendorAccess(estateId) : null,
  ]);

  return details.map((vendor) => ({
    ...vendor,
    history: history.get(vendor.id) ?? [],
    bidUen: bidUens.get(vendor.id) ?? null,
    canDelete: !linkedIds.has(vendor.id),
    access: readAccess && readAccess(vendor.id),
  }));
};

/** Every event about a vendor opens its page. One that was merged or deleted has none. */
export const findVendorThings = async (estateId: number, ids: ReadonlyArray<string>) => {
  if (ids.length === 0) {
    return new Map<string, Thing>();
  }

  const rows = await db
    .select({
      id: vendors.id,
      archivedAt: vendors.archivedAt,
    })
    .from(vendors)
    .where(and(eq(vendors.estateId, estateId), inArray(vendors.id, [...ids])));

  return new Map(
    rows.map(({ id, archivedAt }): [string, Thing] => [
      id,
      {
        href: formatVendorPath(id),
        state: archivedAt && { label: "Archived", tone: "neutral" },
      },
    ]),
  );
};

const names = new Intl.Collator("en", { numeric: true });
