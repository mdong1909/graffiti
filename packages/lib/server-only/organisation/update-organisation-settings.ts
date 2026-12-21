import { db } from '@graffiti/db';
import { OrganisationType } from '@graffiti/db/enums';
import { organisationGlobalSettings } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { normalizeBrandingColors } from '../../utils/normalize-branding-colors';
import { sanitizeBrandingCss } from '../../utils/sanitize-branding-css';
import type { SanitizeBrandingCssWarning } from '../../utils/sanitize-branding-css';
import { buildOrganisationAccessCondition } from './organisation-access';

import type { TUpdateOrganisationSettingsRequest } from '../../types/organisation/update-organisation-settings';

type UpdateOrganisationSettingsOptions = {
  userId: number;
  organisationId: string;
  data: TUpdateOrganisationSettingsRequest['data'];
};

/**
 * Saves the organisation's settings, for its managers. Branding CSS is sanitised here, and the rules it dropped are returned.
 */
export const updateOrganisationSettings = async ({
  userId,
  organisationId,
  data,
}: UpdateOrganisationSettingsOptions) => {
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
    // emailReplyToName,
    emailDocumentSettings,

    // AI features settings.
    aiFeaturesEnabled,
  } = data;

  if (Object.values(data).length === 0) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'No settings to update',
    });
  }

  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
        roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
      }),
    with: {
      organisationGlobalSettings: true,
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You do not have permission to update this organisation.',
    });
  }

  const derivedTypedSignatureEnabled =
    typedSignatureEnabled ?? organisation.organisationGlobalSettings.typedSignatureEnabled;
  const derivedUploadSignatureEnabled =
    uploadSignatureEnabled ?? organisation.organisationGlobalSettings.uploadSignatureEnabled;
  const derivedDrawSignatureEnabled =
    drawSignatureEnabled ?? organisation.organisationGlobalSettings.drawSignatureEnabled;

  const derivedDelegateDocumentOwnership =
    delegateDocumentOwnership ?? organisation.organisationGlobalSettings.delegateDocumentOwnership;

  if (
    derivedTypedSignatureEnabled === false &&
    derivedUploadSignatureEnabled === false &&
    derivedDrawSignatureEnabled === false
  ) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: 'At least one signature type must be enabled',
    });
  }

  const isPersonalOrganisation = organisation.type === OrganisationType.PERSONAL;
  const currentIncludeSenderDetails = organisation.organisationGlobalSettings.includeSenderDetails;

  const isChangingIncludeSenderDetails =
    includeSenderDetails !== undefined && includeSenderDetails !== currentIncludeSenderDetails;

  // Personal teams cannot change the sender details — drop the field (no-op)
  // instead of rejecting the whole update.
  const derivedIncludeSenderDetails =
    isPersonalOrganisation && isChangingIncludeSenderDetails ? undefined : includeSenderDetails;

  // Sanitize custom branding CSS at write time so we can store the safe
  // result and skip per-render sanitisation. Warnings are returned to the
  // UI so the user can see what was dropped.
  let cssWarnings: Array<SanitizeBrandingCssWarning> | undefined;
  let sanitizedBrandingCss: string | undefined;

  if (brandingCss !== undefined) {
    const result = sanitizeBrandingCss(brandingCss);
    sanitizedBrandingCss = result.css;
    cssWarnings = result.warnings;
  }

  // Strip empty-string colour values; collapse to `null` when the payload
  // contains no overrides. Keeps the stored row clean and avoids storing
  // `{}` as a real "override of nothing" (matters more for teams, but the
  // org row stays tidy this way too).
  const normalizedBrandingColors = normalizeBrandingColors(brandingColors);

  await db
    .update(organisationGlobalSettings)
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
      delegateDocumentOwnership: derivedDelegateDocumentOwnership,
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

      // AI features settings.
      aiFeaturesEnabled,
    })
    .where(eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId));

  return {
    cssWarnings: cssWarnings && cssWarnings.length > 0 ? cssWarnings : undefined,
  };
};
