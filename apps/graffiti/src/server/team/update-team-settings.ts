import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "@graffiti/shared/constants/teams.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamType } from "@graffiti/shared/records/enums.ts";
import type { TUpdateTeamSettingsRequest } from "@graffiti/shared/types/team/update-team-settings.types.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamGlobalSettings } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamSettingsOptions = TUpdateTeamSettingsRequest & {
  userId: number;
};

/**
 * Saves the team's settings, for its managers.
 */
export const updateTeamSettings = async ({ userId, teamId, data }: UpdateTeamSettingsOptions) => {
  const {
    // Document related settings.
    documentVisibility,
    documentLanguage,
    documentTimezone,
    documentDateFormat,
    includeSenderDetails,
    includeSigningCertificate,
    includeAuditLog,
    typedSignatureEnabled,
    uploadSignatureEnabled,
    drawSignatureEnabled,
    defaultRecipients,
    delegateDocumentOwnership,
    allowDocumentRejection,
    envelopeExpirationPeriod,
    reminderSettings,

    // Email related settings.
    emailReplyTo,
    emailDocumentSettings,

    // AI features settings.
    aiFeaturesEnabled,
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
        roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP["MANAGE_TEAM"],
      }),
    with: {
      teamGlobalSettings: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "You do not have permission to update this team.",
    });
  }

  const currentSettings = team.teamGlobalSettings;

  if (
    (typedSignatureEnabled ?? currentSettings.typedSignatureEnabled) === false &&
    (uploadSignatureEnabled ?? currentSettings.uploadSignatureEnabled) === false &&
    (drawSignatureEnabled ?? currentSettings.drawSignatureEnabled) === false
  ) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "At least one signature type must be enabled",
    });
  }

  const isChangingIncludeSenderDetails =
    includeSenderDetails !== undefined &&
    includeSenderDetails !== currentSettings.includeSenderDetails;

  // A personal team cannot change the sender details: drop the field instead of rejecting the whole update.
  const derivedIncludeSenderDetails =
    team.type === TeamType.PERSONAL && isChangingIncludeSenderDetails
      ? undefined
      : includeSenderDetails;

  await db
    .update(teamGlobalSettings)
    .set({
      // Document related settings.
      documentVisibility,
      documentLanguage,
      documentTimezone,
      documentDateFormat,
      includeSenderDetails: derivedIncludeSenderDetails,
      includeSigningCertificate,
      includeAuditLog,
      typedSignatureEnabled,
      uploadSignatureEnabled,
      drawSignatureEnabled,
      defaultRecipients,
      delegateDocumentOwnership,
      allowDocumentRejection,
      envelopeExpirationPeriod,
      reminderSettings,

      // Email related settings.
      emailReplyTo,
      emailDocumentSettings,

      // AI features settings.
      aiFeaturesEnabled,
    })
    .where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));
};
