import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { union } from "drizzle-orm/pg-core";

import { db } from "../../../db/client";
import { issues, issueVendors, projectVendors, vendors } from "../../../db/schema/index";

/**
 * The vendors whose people see each of the issues now, by the issue's id: the ones it's shared with, and the ones on its
 * project. It says the same as `isSharedWith` in `visible-issues.server.ts`.
 */
export const findSharedVendors = async (issueIds: ReadonlyArray<string>) => {
  const rows = await union(
    db
      .select({
        issueId: issueVendors.issueId,
        id: vendors.id,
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
      ),
    db
      .select({
        issueId: issues.id,
        id: vendors.id,
        name: vendors.name,
      })
      .from(issues)
      .innerJoin(projectVendors, eq(projectVendors.projectId, issues.projectId))
      .innerJoin(vendors, eq(vendors.id, projectVendors.vendorId))
      .where(and(inArray(issues.id, [...issueIds]), isNull(projectVendors.endedAt))),
  ).orderBy(asc(vendors.name));

  const shared = new Map<string, Array<{ id: string; name: string }>>();

  for (const { issueId, id, name } of rows) {
    shared.set(issueId, [...(shared.get(issueId) ?? []), { id, name }]);
  }

  return shared;
};
