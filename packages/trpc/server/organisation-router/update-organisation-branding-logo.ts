import { db } from '@graffiti/db';
import { organisationGlobalSettings } from '@graffiti/db/schema';
import { ORGANISATION_MEMBER_ROLE_PERMISSIONS_MAP } from '@graffiti/lib/constants/organisations';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { buildBrandingLogoData } from '@graffiti/lib/server-only/branding/store-branding-logo';
import { buildOrganisationAccessCondition } from '@graffiti/lib/server-only/organisation/organisation-access';
import { eq } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import {
  ZUpdateOrganisationBrandingLogoRequestSchema,
  ZUpdateOrganisationBrandingLogoResponseSchema,
} from './update-organisation-branding-logo.types';

export const updateOrganisationBrandingLogoRoute = authenticatedProcedure
  .input(ZUpdateOrganisationBrandingLogoRequestSchema)
  .output(ZUpdateOrganisationBrandingLogoResponseSchema)
  .mutation(async ({ ctx, input }) => {
    const { user } = ctx;
    const { payload, brandingLogo } = input;
    const { organisationId } = payload;

    ctx.logger.info({
      input: {
        organisationId,
      },
    });

    const organisation = await db.query.organisations.findFirst({
      where: (organisation) =>
        buildOrganisationAccessCondition(organisation, {
          organisationId,
          userId: user.id,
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
  });
