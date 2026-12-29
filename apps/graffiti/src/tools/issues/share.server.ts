import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  estateMembers,
  issueFollowers,
  issueReads,
  issueVendors,
  vendors,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { isActiveMember } from "../../server/team/active-member";
import { refuse } from "../vendors/change-vendor.server";
import { findContractorVendors } from "../vendors/contractor-vendors.server";
import { changeOwner, lockIssue, NEVER } from "./change-issue.server";
import { findDefaultOwner } from "./default-owner.server";
import { requireIssuesMembership } from "./require-issues-team.server";
import type { IssueVendorInput } from "./schema";
import { isSharedByVendor } from "./visible-issues.server";

/** Lets a vendor's people see an issue, with everything said on it so far and its files. */
export const shareIssue = async (userId: number, { id, vendorId }: IssueVendorInput) => {
  const member = await requireIssuesMembership(userId, "issues.update");
  const { estateId } = member;

  await db.transaction(async (tx) => {
    const { title } = await lockIssue(tx, member, id);
    const vendor = (await findContractorVendors(tx, estateId)).find((each) => each.id === vendorId);

    if (!vendor) {
      throw refuse("Nobody from that vendor has access to Graffiti.");
    }

    const link = await findLink(tx, { id, vendorId });

    if (link?.sharedAt && !link.unsharedAt) {
      return;
    }

    const now = new Date();
    const shared = {
      sharedAt: now,
      sharedById: userId,
      unsharedAt: null,
    };

    await tx
      .insert(issueVendors)
      .values({
        issueId: id,
        vendorId,
        createdAt: now,
        ...shared,
      })
      .onConflictDoUpdate({
        target: [issueVendors.issueId, issueVendors.vendorId],
        set: shared,
      });

    const userIds = await findContractorIds(tx, vendorId);

    // News to them, however old it is.
    if (userIds.length > 0) {
      await tx
        .insert(issueReads)
        .values(
          userIds.map((each) => ({
            issueId: id,
            userId: each,
            readAt: NEVER,
          })),
        )
        .onConflictDoUpdate({
          target: [issueReads.issueId, issueReads.userId],
          set: {
            readAt: NEVER,
          },
        });
    }

    await recordEvent(tx, {
      kind: "issues.shared",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title,
        vendor: vendor.name,
        vendorId,
      },
    });
  });

  return id;
};

/**
 * Hides an issue from a vendor's people at once, with its files, except for the ones they uploaded. One of them who has
 * it hands it to whoever gets new ones.
 */
export const stopSharingIssue = async (userId: number, { id, vendorId }: IssueVendorInput) => {
  const member = await requireIssuesMembership(userId, "issues.update");
  const { estateId } = member;

  await db.transaction(async (tx) => {
    const issue = await lockIssue(tx, member, id);
    const link = await findLink(tx, { id, vendorId });

    if (!link?.sharedAt || link.unsharedAt) {
      return;
    }

    if (link.isTheirs) {
      throw refuse("They opened this issue, so they see it for as long as they have access.");
    }

    await tx
      .update(issueVendors)
      .set({
        unsharedAt: new Date(),
      })
      .where(isLink({ id, vendorId }));

    const userIds = await findContractorIds(tx, vendorId);

    await tx
      .delete(issueFollowers)
      .where(and(eq(issueFollowers.issueId, id), inArray(issueFollowers.userId, userIds)));
    await recordEvent(tx, {
      kind: "issues.unshared",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: issue.title,
        vendor: link.name,
        vendorId,
      },
    });

    if (userIds.includes(issue.ownerId)) {
      await changeOwner(tx, {
        estateId,
        userId,
        issueId: id,
        title: issue.title,
        ownerId: await findDefaultOwner(tx, estateId),
      });
    }
  });

  return id;
};

const isLink = ({ id, vendorId }: IssueVendorInput) =>
  and(eq(issueVendors.issueId, id), eq(issueVendors.vendorId, vendorId));

const findLink = async (tx: Tx, input: IssueVendorInput) => {
  const [link] = await tx
    .select({
      name: vendors.name,
      sharedAt: issueVendors.sharedAt,
      unsharedAt: issueVendors.unsharedAt,
      sharerId: estateMembers.id,
    })
    .from(issueVendors)
    .innerJoin(vendors, eq(vendors.id, issueVendors.vendorId))
    .leftJoin(estateMembers, isSharedByVendor())
    .where(isLink(input));

  return link && { ...link, isTheirs: link.sharerId !== null };
};

const findContractorIds = async (tx: Tx, vendorId: string) => {
  const rows = await tx
    .select({
      userId: estateMembers.userId,
    })
    .from(estateMembers)
    .where(and(eq(estateMembers.vendorId, vendorId), isActiveMember(estateMembers)));

  return rows.map(({ userId }) => userId);
};
