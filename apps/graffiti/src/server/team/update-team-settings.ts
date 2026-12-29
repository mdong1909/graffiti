import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TUpdateTeamSettingsRequest } from "@graffiti/shared/types/team/update-team-settings.types.ts";
import { and, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateGlobalSettings, estateMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamSettingsOptions = TUpdateTeamSettingsRequest & {
  userId: number;
};

/**
 * Saves the team's settings, for its admins.
 */
export const updateTeamSettings = async ({ userId, estateId, data }: UpdateTeamSettingsOptions) => {
  const {
    mcstNumber,
    documentTimezone,
    documentDateFormat,
    includeSenderDetails,
    includeSigningCertificate,
    defaultRecipients,
    delegateDocumentOwnership,
    issueOwnerId,
    fileEmailSenderIds,
  } = data;

  if (Object.values(data).length === 0) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "No settings to update",
    });
  }

  const team = await db.query.estates.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        estateId,
        userId,
        permission: "estate.manage",
      }),
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "You do not have permission to update this team.",
    });
  }

  if (issueOwnerId !== undefined) {
    const member = await db.query.estateMembers.findFirst({
      where: and(
        eq(estateMembers.estateId, estateId),
        eq(estateMembers.userId, issueOwnerId),
        isActiveMember(estateMembers),
        isNull(estateMembers.vendorId),
      ),
      columns: {
        id: true,
      },
    });

    if (!member) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "New issues can only go to an active member of the estate who isn't a contractor",
      });
    }
  }

  const senderIds = fileEmailSenderIds && [...new Set(fileEmailSenderIds)];

  if (senderIds && senderIds.length > 0) {
    const members = await db
      .select({
        userId: estateMembers.userId,
      })
      .from(estateMembers)
      .where(
        and(
          eq(estateMembers.estateId, estateId),
          inArray(estateMembers.userId, senderIds),
          isActiveMember(estateMembers),
        ),
      );

    if (members.length !== senderIds.length) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Only active members of the estate can email files to it",
      });
    }
  }

  await db
    .update(estateGlobalSettings)
    .set({
      mcstNumber: mcstNumber === "" ? null : mcstNumber,
      documentTimezone,
      documentDateFormat,
      includeSenderDetails,
      includeSigningCertificate,
      defaultRecipients,
      delegateDocumentOwnership,
      issueOwnerId,
      fileEmailSenderIds: senderIds,
    })
    .where(eq(estateGlobalSettings.id, team.estateGlobalSettingsId));
};
