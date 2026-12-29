import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { and, eq, exists, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { SQL, SQLWrapper } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMembers, issues, issueVendors, vendors } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";

/**
 * Matches the issues a member may see: all of the estate's, or for a contractor the ones shared with their vendor.
 * Every read and change of an issue asks this, so there is one place that decides.
 */
export const isVisibleIssue = (member: ActiveMembership): SQL => {
  if (hasPermission(member, "issues.view")) {
    return eq(issues.estateId, member.estateId);
  }

  if (!hasPermission(member, "issues.viewShared") || member.vendorId === null) {
    return sql`false`;
  }

  return sql`(${and(
    eq(issues.estateId, member.estateId),
    isSharedWith(issues.id, sql`${member.vendorId}`),
  )})`;
};

/** Matches when the issue is shared with the vendor now. */
const isSharedWith = (issueId: SQLWrapper, vendorId: SQLWrapper) =>
  exists(
    db
      .select({
        id: issueVendors.issueId,
      })
      .from(issueVendors)
      .where(
        and(
          eq(issueVendors.issueId, issueId),
          eq(issueVendors.vendorId, vendorId),
          isNotNull(issueVendors.sharedAt),
          isNull(issueVendors.unsharedAt),
        ),
      ),
  );

/** Matches the members, in a query over them, who may see an issue: the estate's own people, and whom it's shared with. */
export const canSeeIssue = (issueId: SQLWrapper) =>
  or(isNull(estateMembers.vendorId), isSharedWith(issueId, estateMembers.vendorId));

/** Joins the vendor's own person who shared it, which they only do by opening it. */
export const isSharedByVendor = () =>
  and(
    eq(estateMembers.userId, issueVendors.sharedById),
    eq(estateMembers.estateId, vendors.estateId),
    eq(estateMembers.vendorId, issueVendors.vendorId),
  );

/** Whether they see all there is to an issue. A contractor isn't shown its tenders, signing or other vendors. */
export const seesWholeIssue = (member: ActiveMembership) => hasPermission(member, "issues.view");

/** What a contractor reads instead of an email address, which stands in for a name nobody gave. */
export const hideEmails = (text: string) => text.replaceAll(/[^\s@]+@[^\s@]+/g, "someone");
