import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { organisationClaims, organisations } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { jobs } from '../../jobs/client';
import type { TAdminOrganisationData } from '../../types/admin/organisation';
import { hasOrganisationLimitsChanged } from '../../universal/organisation-limit-changes';
import { logger } from '../../utils/logger';

type AdminUpdateOrganisationOptions = {
  organisationId: string;
  data: TAdminOrganisationData;
  notifyOrganisation?: boolean;
};

/**
 * Updates an organisation's details and claims as an admin, and emails its owner when asked to and a limit changed.
 */
export const adminUpdateOrganisation = async ({
  organisationId,
  data,
  notifyOrganisation,
}: AdminUpdateOrganisationOptions) => {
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
    return {
      isNotificationSent: false,
    };
  }

  if (!isLimitsChanged) {
    logger.info({
      msg: 'Skipping organisation limits updated email, no limits changed',
      organisationId,
    });

    return {
      isNotificationSent: false,
    };
  }

  await jobs.triggerJob({
    name: 'send.organisation-limits-updated.email',
    payload: {
      organisationId,
    },
  });

  return {
    isNotificationSent: true,
  };
};
