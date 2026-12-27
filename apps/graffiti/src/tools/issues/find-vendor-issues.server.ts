import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { issues, issueVendors } from "../../../db/schema/index";

/** Each vendor on each of the team's issues. */
export const findVendorIssues = async (estateId: number) =>
  await db
    .select({
      vendorId: issueVendors.vendorId,
      id: issues.id,
      number: issues.number,
      title: issues.title,
      status: issues.status,
      createdAt: issues.createdAt,
    })
    .from(issueVendors)
    .innerJoin(issues, eq(issues.id, issueVendors.issueId))
    .where(eq(issues.estateId, estateId));
