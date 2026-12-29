import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import type { VendorAccess } from "@graffiti/shared/vendors/vendor.ts";
import { and, asc, desc, eq, gt, isNotNull, isNull } from "drizzle-orm";
import { groupBy } from "remeda";

import { db } from "../../../db/client";
import {
  estateMemberInvites,
  estateMembers,
  issueComments,
  issues,
  issueVendors,
  projectVendors,
  users,
  vendors,
} from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";

/** Who can use the app for each vendor, by its id, and the issues it saw before. For someone who manages people. */
export const findVendorAccess = async (
  estateId: number,
): Promise<(vendorId: string) => VendorAccess> => {
  const [people, invites, pastIssues] = await Promise.all([
    db
      .select({
        vendorId: estateMembers.vendorId,
        id: estateMembers.id,
        name: users.name,
        email: users.email,
      })
      .from(estateMembers)
      .innerJoin(users, eq(users.id, estateMembers.userId))
      .where(
        and(
          eq(estateMembers.estateId, estateId),
          isNotNull(estateMembers.vendorId),
          isActiveMember(estateMembers),
        ),
      )
      .orderBy(asc(estateMembers.createdAt), asc(estateMembers.id)),
    db
      .select({
        vendorId: estateMemberInvites.vendorId,
        id: estateMemberInvites.id,
        email: estateMemberInvites.email,
        expiresAt: estateMemberInvites.expiresAt,
      })
      .from(estateMemberInvites)
      .where(
        and(
          eq(estateMemberInvites.estateId, estateId),
          isNotNull(estateMemberInvites.vendorId),
          eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
        ),
      )
      .orderBy(asc(estateMemberInvites.createdAt), asc(estateMemberInvites.id)),
    db
      .select({
        vendorId: issueVendors.vendorId,
        id: issues.id,
        number: issues.number,
        title: issues.title,
        newCommentCount: db.$count(
          issueComments,
          and(
            eq(issueComments.issueId, issueVendors.issueId),
            gt(issueComments.createdAt, issueVendors.unsharedAt),
            isNull(issueComments.deletedAt),
          ),
        ),
      })
      .from(issueVendors)
      .innerJoin(issues, eq(issues.id, issueVendors.issueId))
      .innerJoin(vendors, eq(vendors.id, issueVendors.vendorId))
      .leftJoin(
        projectVendors,
        and(
          eq(projectVendors.projectId, issues.projectId),
          eq(projectVendors.vendorId, issueVendors.vendorId),
          isNull(projectVendors.endedAt),
        ),
      )
      .where(
        and(
          eq(vendors.estateId, estateId),
          isNotNull(issueVendors.unsharedAt),
          // They see it now, through its project.
          isNull(projectVendors.vendorId),
        ),
      )
      .orderBy(desc(issues.number)),
  ]);

  const peopleOf = groupBy(people, ({ vendorId }) => vendorId ?? "");
  const invitesOf = groupBy(invites, ({ vendorId }) => vendorId ?? "");
  const pastIssuesOf = groupBy(pastIssues, ({ vendorId }) => vendorId);
  const now = new Date();

  return (vendorId) => ({
    people: (peopleOf[vendorId] ?? []).map(({ id, name, email }) => ({ id, name, email })),
    invites: (invitesOf[vendorId] ?? []).map(({ id, email, expiresAt }) => ({
      id,
      email,
      isExpired: expiresAt <= now,
    })),
    pastIssues: (pastIssuesOf[vendorId] ?? []).map(({ id, number, title, newCommentCount }) => ({
      id,
      number,
      title,
      newCommentCount,
    })),
  });
};
