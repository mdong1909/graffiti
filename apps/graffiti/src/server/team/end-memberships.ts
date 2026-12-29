import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import { and, inArray, or } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { sessions, estateMembers, estates, users } from "../../../db/schema/index";
import { moveOpenIssues } from "../../tools/issues/default-owner.server";
import { stopSharingWithVendor } from "../../tools/issues/stop-sharing-with-vendor.server";
import { hasContractors } from "../../tools/vendors/contractor-vendors.server";
import { jobs } from "../jobs/client";
import { isActiveMember } from "./active-member";
import { moveOpenEnvelopes } from "./move-open-envelopes";
import { tellOfLeaving } from "./tell-admins";

type EndMembershipsOptions = {
  userIds: Array<number>;
  /** Who ends them. */
  endedById: number;
  requestMetadata: ApiRequestMetadata;
};

/**
 * Ends people's memberships: their accounts are switched off and signed out, and their rows stay. What they finished
 * keeps their name, and an admin takes over what they had open (`moveOpenEnvelopes`). Their open
 * issues go to whoever gets new ones. A vendor whose last person leaves stops seeing every issue.
 */
export const endMemberships = async (options: EndMembershipsOptions) => {
  await tellAdminsByEmail(await db.transaction(async (tx) => await endMembershipsIn(tx, options)));
};

type EndedMember = {
  estateId: number;
  userId: number;
};

/** The same inside a transaction. Pass what it returns to `tellAdminsByEmail` once that is saved. */
export const endMembershipsIn = async (
  tx: Tx,
  { userIds, endedById, requestMetadata }: EndMembershipsOptions,
): Promise<Array<EndedMember>> => {
  if (userIds.length === 0) {
    return [];
  }

  // The lock keeps ownership from moving to one of these people while their membership ends.
  const affectedTeams = await tx
    .select({
      id: estates.id,
      ownerUserId: estates.ownerUserId,
    })
    .from(estates)
    .where(
      or(
        inArray(estates.ownerUserId, userIds),
        inArray(
          estates.id,
          tx
            .select({ id: estateMembers.estateId })
            .from(estateMembers)
            .where(inArray(estateMembers.userId, userIds)),
        ),
      ),
    )
    .orderBy(estates.id)
    .for("update");

  if (affectedTeams.some((team) => userIds.includes(team.ownerUserId))) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: "The owner's account cannot be switched off. Transfer ownership first.",
    });
  }

  for (const team of affectedTeams) {
    await moveOpenEnvelopes(tx, {
      estateId: team.id,
      userIds,
      requestMetadata,
    });
    await moveOpenIssues(tx, {
      estateId: team.id,
      userIds,
    });
  }

  const ended = await tx
    .update(estateMembers)
    .set({
      endedAt: new Date(),
    })
    .where(and(inArray(estateMembers.userId, userIds), isActiveMember(estateMembers)))
    .returning({
      estateId: estateMembers.estateId,
      userId: estateMembers.userId,
      vendorId: estateMembers.vendorId,
    });

  await tx
    .update(users)
    .set({
      banned: true,
    })
    .where(inArray(users.id, userIds));

  for (const { estateId, userId } of ended) {
    await tellOfLeaving(tx, {
      estateId,
      userId,
      endedById,
    });
  }

  await tx.delete(sessions).where(inArray(sessions.userId, userIds));

  for (const { estateId, vendorId } of ended) {
    // Whoever is hired for the vendor later isn't to see what these people did.
    if (vendorId !== null && !(await hasContractors(tx, { estateId, vendorId }))) {
      await stopSharingWithVendor(tx, { estateId, vendorId, userId: endedById });
    }
  }

  return ended;
};

export const tellAdminsByEmail = async (endedMembers: ReadonlyArray<EndedMember>) => {
  for (const { estateId, userId } of endedMembers) {
    await jobs.triggerJob({
      name: "send.team-member-left.email",
      payload: {
        estateId,
        memberUserId: userId,
      },
    });
  }
};
