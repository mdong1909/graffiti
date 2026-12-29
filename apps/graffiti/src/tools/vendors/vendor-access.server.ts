import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { EstateMemberInviteStatus, EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import type { InviteContractorsInput } from "@graffiti/shared/vendors/inputs.ts";
import { and, eq, inArray, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { estateMemberInvites, estateMembers, estates, users } from "../../../db/schema/index";
import { isActiveMember } from "../../server/team/active-member";
import { replaceInvites, sendInviteEmails } from "../../server/team/create-team-member-invites";
import { endMembershipsIn, tellAdminsByEmail } from "../../server/team/end-memberships";
import { isPendingInvite } from "../../server/team/pending-invite";
import { joinProjects } from "../issues/change-project.server";
import { requireIssuesMembership } from "../issues/require-issues-team.server";
import { stopSharingWithVendor } from "../issues/stop-sharing-with-vendor.server";
import { refuse } from "./change-vendor.server";
import { hasContractors } from "./contractor-vendors.server";
import { lockVendorAccess } from "./lock-vendor-access.server";
import { requireVendorsTeam } from "./require-vendors-team.server";

/**
 * Invites people who work for a vendor. Someone whose access ended gets their account back by accepting, and sees the
 * files the vendor uploaded, but none of the issues it was part of. The vendor goes on `projectIds` in the same
 * transaction, so nobody is invited without the projects they were invited for.
 */
export const inviteContractors = async (
  user: { id: number; name: string },
  { id, emails, projectIds }: InviteContractorsInput,
) => {
  const estateId = await requireVendorsTeam(user.id, "people.manage");

  const projectMember =
    projectIds.length > 0 ? await requireIssuesMembership(user.id, "issues.update") : null;

  const { team, invites } = await db.transaction(async (tx) => {
    const estate = await findEstate(tx, estateId);
    const vendor = await lockVendorAccess(tx, estateId, id);

    if (vendor.archivedAt) {
      throw refuse(`${vendor.name} is archived. Put it back in the list first.`);
    }

    await refuseKnownPeople(tx, { estateId, vendorId: id, emails });

    // Sharing can outlive the last person, as when an invite expires. Nothing of it is for whoever comes now.
    if (!(await hasContractors(tx, { estateId, vendorId: id }))) {
      await stopSharingWithVendor(tx, { estateId, vendorId: id, userId: user.id });
    }

    const created = await replaceInvites(
      tx,
      estateId,
      emails.map((email) => ({
        email,
        role: EstateMemberRole.CONTRACTOR,
        isAdmin: false,
        vendorId: id,
      })),
    );

    // Only a vendor with someone invited can be on one.
    if (projectMember) {
      await joinProjects(tx, {
        member: projectMember,
        userId: user.id,
        vendorId: id,
        projectIds,
      });
    }

    return {
      team: estate,
      invites: created,
    };
  });

  await sendInviteEmails({ team, senderName: user.name, invites });
};

type EndVendorAccessOptions = {
  id: string;
  userId: number;
  requestMetadata: ApiRequestMetadata;
};

/** Signs out everyone who works for a vendor, withdraws its invites and stops sharing every issue with it. */
export const endVendorAccess = async ({ id, userId, requestMetadata }: EndVendorAccessOptions) => {
  const estateId = await requireVendorsTeam(userId, "people.manage");

  const ended = await db.transaction(async (tx) => {
    await lockVendorAccess(tx, estateId, id);

    return await endVendorAccessIn(tx, { estateId, id, userId, requestMetadata });
  });

  await tellAdminsByEmail(ended);
};

/** The same inside a transaction that called `lockVendorAccess`. */
export const endVendorAccessIn = async (
  tx: Tx,
  { estateId, id, userId, requestMetadata }: EndVendorAccessOptions & { estateId: number },
) => {
  await tx
    .delete(estateMemberInvites)
    .where(
      and(
        eq(estateMemberInvites.vendorId, id),
        eq(estateMemberInvites.status, EstateMemberInviteStatus.PENDING),
      ),
    );

  const people = await tx
    .select({
      userId: estateMembers.userId,
    })
    .from(estateMembers)
    .where(and(eq(estateMembers.vendorId, id), isActiveMember(estateMembers)));

  const ended = await endMembershipsIn(tx, {
    userIds: people.map((person) => person.userId),
    endedById: userId,
    requestMetadata,
  });

  await stopSharingWithVendor(tx, { estateId, vendorId: id, userId });

  return ended;
};

const findEstate = async (tx: Tx, estateId: number) => {
  const [estate] = await tx
    .select({
      id: estates.id,
      name: estates.name,
    })
    .from(estates)
    .where(eq(estates.id, estateId));

  if (!estate) {
    throw new AppError(AppErrorCode.NOT_FOUND);
  }

  return estate;
};

type RefuseKnownPeopleOptions = {
  estateId: number;
  vendorId: string;
  emails: ReadonlyArray<string>;
};

/** A contractor whose access ended may come back, for any vendor. The estate's own people never turn into one. */
const refuseKnownPeople = async (
  tx: Tx,
  { estateId, vendorId, emails }: RefuseKnownPeopleOptions,
) => {
  const members = await tx
    .select({
      email: users.email,
      vendorId: estateMembers.vendorId,
      endedAt: estateMembers.endedAt,
    })
    .from(estateMembers)
    .innerJoin(users, eq(users.id, estateMembers.userId))
    .where(
      and(eq(estateMembers.estateId, estateId), inArray(sql`lower(${users.email})`, [...emails])),
    );

  for (const member of members) {
    if (member.vendorId === null) {
      throw refuse(
        member.endedAt
          ? `${member.email} was one of the estate’s own people before, so they can’t be a contractor.`
          : `${member.email} is one of the estate’s own people already.`,
      );
    }

    if (!member.endedAt) {
      throw refuse(
        member.vendorId === vendorId
          ? `${member.email} has access already.`
          : `${member.email} has access through another vendor. End that first.`,
      );
    }
  }

  const [invited] = await tx
    .select({
      email: estateMemberInvites.email,
    })
    .from(estateMemberInvites)
    .where(
      and(
        eq(estateMemberInvites.estateId, estateId),
        inArray(sql`lower(${estateMemberInvites.email})`, [...emails]),
        isPendingInvite(),
      ),
    )
    .limit(1);

  if (invited) {
    throw refuse(`${invited.email} is invited already.`);
  }
};
