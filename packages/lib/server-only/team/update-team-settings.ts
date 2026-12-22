import { db } from "@graffiti/db";
import { TeamType } from "@graffiti/db/enums";
import { teamGlobalSettings } from "@graffiti/db/schema";
import { eq } from "drizzle-orm";

import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from "../../constants/teams";
import { AppError, AppErrorCode } from "../../errors/app-error";
import type { TUpdateTeamSettingsRequest } from "../../types/team/update-team-settings.types";
import { normalizeBrandingColors } from "../../utils/normalize-branding-colors";
import { sanitizeBrandingCss } from "../../utils/sanitize-branding-css";
import type { SanitizeBrandingCssWarning } from "../../utils/sanitize-branding-css";
import { buildTeamAccessCondition } from "./team-access";

export type UpdateTeamSettingsOptions = TUpdateTeamSettingsRequest & {
  userId: number;
};

/**
 * Saves the team's settings, for its managers. Branding CSS is sanitised here, and the rules it dropped are
 * returned.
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

    // Branding related settings.
    brandingEnabled,
    brandingUrl,
    brandingCompanyDetails,
    brandingColors,
    brandingCss,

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

  // Sanitised at write time so renders can use the stored CSS as it is. The warnings tell the user what was dropped.
  let cssWarnings: Array<SanitizeBrandingCssWarning> | undefined;
  let sanitizedBrandingCss: string | undefined;

  if (brandingCss !== undefined) {
    const result = sanitizeBrandingCss(brandingCss);
    sanitizedBrandingCss = result.css;
    cssWarnings = result.warnings;
  }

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

      // Branding related settings.
      brandingEnabled,
      brandingUrl,
      brandingCompanyDetails,
      // Collapses a payload with no colours to null rather than storing `{}`.
      brandingColors: normalizeBrandingColors(brandingColors),
      brandingCss: sanitizedBrandingCss,

      // Email related settings.
      emailReplyTo,
      emailDocumentSettings,

      // AI features settings.
      aiFeaturesEnabled,
    })
    .where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));

  return {
    cssWarnings: cssWarnings && cssWarnings.length > 0 ? cssWarnings : undefined,
  };
};
