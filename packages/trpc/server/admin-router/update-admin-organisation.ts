import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { organisationClaims, organisations } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { jobs } from '@graffiti/lib/jobs/client';
import { hasOrganisationLimitsChanged } from '@graffiti/lib/universal/organisation-limit-changes';

import { adminProcedure } from '../trpc';
import {
  ZUpdateAdminOrganisationRequestSchema,
  ZUpdateAdminOrganisationResponseSchema,
} from './update-admin-organisation.types';

export const updateAdminOrganisationRoute = adminProcedure
  .input(ZUpdateAdminOrganisationRequestSchema)
  .output(ZUpdateAdminOrganisationResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { organisationId, data, notifyOrganisation } = input;

    ctx.logger.info({
      input: {
        organisationId,
        notifyOrganisation,
      },
    });

    const organisation = await db.query.organisations.findFirst({
      where: eq(organisations.id, organisationId),
      with: {
        organisationClaim: true,
      },
    });

    if (!organisation) {
      throw new AppError(AppErrorCode.NOT_FOUND);
    }

    const { name, url, claims, originalSubscriptionClaimId } = data;

    const isLimitsChanged = claims ? hasOrganisationLimitsChanged(organisation.organisationClaim, claims) : false;

    if (name !== undefined || url !== undefined) {
      await db
        .update(organisations)
        .set({
          name,
          url,
        })
        .where(eq(organisations.id, organisationId));
    }

    if (claims || originalSubscriptionClaimId !== undefined) {
      await db
        .update(organisationClaims)
        .set({
          ...claims,
          originalSubscriptionClaimId,
        })
        .where(eq(organisationClaims.id, organisation.organisationClaimId));
    }

    if (!notifyOrganisation) {
      return { isNotificationSent: false };
    }

    if (!isLimitsChanged) {
      ctx.logger.info({
        msg: 'Skipping organisation limits updated email, no limits changed',
        organisationId,
      });

      return { isNotificationSent: false };
    }

    await jobs.triggerJob({
      name: 'send.organisation-limits-updated.email',
      payload: {
        organisationId,
      },
    });

    return { isNotificationSent: true };
  });
