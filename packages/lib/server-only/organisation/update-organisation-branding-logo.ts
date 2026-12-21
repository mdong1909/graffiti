import { db } from '@graffiti/db';
import { organisationGlobalSettings } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '../../constants/organisations';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { buildBrandingLogoData } from '../branding/store-branding-logo';
import { buildOrganisationAccessCondition } from './organisation-access';

type UpdateOrganisationBrandingLogoOptions = {
  userId: number;
  organisationId: string;
  brandingLogo?: File;
};

/**
 * Stores the organisation's branding logo, or clears it when `brandingLogo` is left out, for its managers.
 */
export const updateOrganisationBrandingLogo = async ({
  userId,
  organisationId,
  brandingLogo,
}: UpdateOrganisationBrandingLogoOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: (organisation) =>
      buildOrganisationAccessCondition(organisation, {
        organisationId,
        userId,
        roles: ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP['MANAGE_ORGANISATION'],
      }),
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You do not have permission to update this organisation.',
    });
  }

  // Setting a logo requires the custom-branding entitlement; clearing it is
  // always allowed so a downgraded organisation can still remove its logo.
  const brandingLogoValue = brandingLogo ? await buildBrandingLogoData(brandingLogo) : '';

  await db
    .update(organisationGlobalSettings)
    .set({
      brandingLogo: brandingLogoValue,
    })
    .where(eq(organisationGlobalSettings.id, organisation.organisationGlobalSettingsId));
};
