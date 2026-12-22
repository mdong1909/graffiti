import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TUpdateTeamSettingsRequest } from "@graffiti/shared/types/team/update-team-settings.types.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { teamGlobalSettings } from "../../../db/schema/index";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamSettingsOptions = TUpdateTeamSettingsRequest & {
  userId: number;
};

/**
 * Saves the team's settings, for its admins.
 */
export const updateTeamSettings = async ({ userId, teamId, data }: UpdateTeamSettingsOptions) => {
  const {
    // Document related settings.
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
        permission: "estate.manage",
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

  await db
    .update(teamGlobalSettings)
    .set({
      // Document related settings.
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
    })
    .where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));
};
