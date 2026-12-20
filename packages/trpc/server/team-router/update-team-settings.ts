import { db } from '@graffiti/db';
import { OrganisationType } from '@graffiti/db/enums';
import { teamGlobalSettings } from '@graffiti/db/schema';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/organisations';
import { TEAM_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/teams';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import { buildTeamAccessCondition } from '@graffiti/lib/server-only/team/team-access';
import { normalizeBrandingColors } from '@graffiti/lib/utils/normalize-branding-colors';
import { sanitizeBrandingCss } from '@graffiti/lib/utils/sanitize-branding-css';
import type { SanitizeBrandingCssWarning } from '@graffiti/lib/utils/sanitize-branding-css';
import { eq } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import { ZUpdateTeamSettingsRequestSchema, ZUpdateTeamSettingsResponseSchema } from './update-team-settings.types';

export const updateTeamSettingsRoute = authenticatedProcedure
  .input(ZUpdateTeamSettingsRequestSchema)
  .output(ZUpdateTeamSettingsResponseSchema)
  .mutation(async ({ ctx, input }) => {
    const { user } = ctx;
    const { teamId, data } = input;

    ctx.logger.info({
      input: {
        teamId,
      },
    });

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
      // emailReplyToName,
      emailDocumentSettings,

      // Default recipients settings.
      defaultRecipients,
      // AI features settings.
      aiFeaturesEnabled,
    } = data;

    if (Object.values(data).length === 0) {
      throw new AppError(AppErrorCode.INVALID_BODY, {
        message: 'No settings to update',
      });
    }

    // Signatures will only be inherited if all are NULL.
    if (typedSignatureEnabled === false && uploadSignatureEnabled === false && drawSignatureEnabled === false) {
      throw new AppError(AppErrorCode.INVALID_BODY, {
        message: 'At least one signature type must be enabled',
      });
    }

    const team = await db.query.teams.findFirst({
      where: (team) =>
        buildTeamAccessCondition(team, {
          teamId,
          userId: user.id,
          roles: TEAM_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_TEAM'],
        }),
    });

    if (!team) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: 'You do not have permission to update this team.',
      });
    }

    const organisation = await db.query.organisations.findFirst({
      where: (organisation) =>
        buildOrganisationAccessCondition(organisation, {
          organisationId: team.organisationId,
          userId: user.id,
          roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
        }),
      columns: {
        type: true,
      },
      with: {
        organisationGlobalSettings: {
          columns: {
            includeSenderDetails: true,
          },
        },
      },
    });

    const isPersonalOrganisation = organisation?.type === OrganisationType.PERSONAL;
    const currentIncludeSenderDetails = organisation?.organisationGlobalSettings.includeSenderDetails;

    const isChangingIncludeSenderDetails =
      includeSenderDetails !== undefined && includeSenderDetails !== currentIncludeSenderDetails;

    // Personal teams cannot change the sender details — drop the field (no-op)
    // instead of rejecting the whole update.
    const derivedIncludeSenderDetails =
      isPersonalOrganisation && isChangingIncludeSenderDetails ? undefined : includeSenderDetails;

    // Sanitize custom branding CSS at write time. `null` means inherit-from-org
    // for teams, so only run the sanitiser when an explicit string is provided.
    // An empty string after sanitisation is collapsed to `null` so the team
    // row inherits rather than persisting an empty override.
    let cssWarnings: Array<SanitizeBrandingCssWarning> | undefined;
    let sanitizedBrandingCss: string | null | undefined;

    if (brandingCss === null) {
      sanitizedBrandingCss = null;
    } else if (typeof brandingCss === 'string') {
      const result = sanitizeBrandingCss(brandingCss);
      sanitizedBrandingCss = result.css.trim() === '' ? null : result.css;
      cssWarnings = result.warnings;
    }

    // Strip empty-string colour values; collapse to `null` when the payload
    // contains no overrides. For teams this matters because brandingEnabled
    // = null inherits from the org — leaving `{}` here would persist a real
    // override of nothing once a team toggles brandingEnabled = true.
    const normalizedBrandingColors = normalizeBrandingColors(brandingColors);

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
        delegateDocumentOwnership,
        allowDocumentRejection,
        envelopeExpirationPeriod,
        reminderSettings,

        // Branding related settings.
        brandingEnabled,
        brandingUrl,
        brandingCompanyDetails,
        brandingColors: normalizedBrandingColors,
        brandingCss: sanitizedBrandingCss,

        // Email related settings.
        emailReplyTo,
        // emailReplyToName,
        emailDocumentSettings,
        defaultRecipients,

        // AI features settings.
        aiFeaturesEnabled,
      })
      .where(eq(teamGlobalSettings.id, team.teamGlobalSettingsId));

    return {
      cssWarnings: cssWarnings && cssWarnings.length > 0 ? cssWarnings : undefined,
    };
  });
