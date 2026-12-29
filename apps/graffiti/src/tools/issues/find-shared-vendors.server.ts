import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { issueVendors, vendors } from "../../../db/schema/index";

/** The names of the vendors whose people see each of the issues now, by the issue's id. */
export const findSharedVendors = async (issueIds: ReadonlyArray<string>) => {
  const rows = await db
    .select({
      issueId: issueVendors.issueId,
      name: vendors.name,
    })
    .from(issueVendors)
    .innerJoin(vendors, eq(vendors.id, issueVendors.vendorId))
    .where(
      and(
        inArray(issueVendors.issueId, [...issueIds]),
        isNotNull(issueVendors.sharedAt),
        isNull(issueVendors.unsharedAt),
      ),
    )
    .orderBy(asc(vendors.name));

  const names = new Map<string, Array<string>>();

  for (const { issueId, name } of rows) {
    names.set(issueId, [...(names.get(issueId) ?? []), name]);
  }

  return names;
};
