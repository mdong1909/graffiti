import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { TUpdateTeamSettingsRequest } from "@graffiti/shared/types/team/update-team-settings.types.ts";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamGlobalSettings, teamMembers } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamSettingsOptions = TUpdateTeamSettingsRequest & {
  userId: number;
};

/**
 * Saves the team's settings, for its admins.
 */
export const updateTeamSettings = async ({ userId, teamId, data }: UpdateTeamSettingsOptions) => {
  const {
    mcstNumber,
    documentTimezone,
    documentDateFormat,
    includeSenderDetails,
    includeSigningCertificate,
    defaultRecipients,
    delegateDocumentOwnership,
    issueOwnerId,
  } = data;

  if (Object.values(data).length === 0) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "No settings to update",
    });
  }

  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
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
    const agent = await db.query.teamMembers.findFirst({
      where: and(
        eq(teamMembers.teamId, teamId),
        eq(teamMembers.userId, issueOwnerId),
        eq(teamMembers.role, TeamMemberRole.AGENT),
        isActiveMember(teamMembers),
      ),
      columns: {
        id: true,
      },
    });

    if (!agent) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "New issues can only go to an agent of the estate",
      });
    }
  }

  await db
    .update(teamGlobalSettings)
    .set({
      mcstNumber: mcstNumber === "" ? null : mcstNumber,
      documentTimezone,
      documentDateFormat,
      includeSenderDetails,
      includeSigningCertificate,
      defaultRecipients,
      delegateDocumentOwnership,
      issueOwnerId,
    })
    .where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));
};
