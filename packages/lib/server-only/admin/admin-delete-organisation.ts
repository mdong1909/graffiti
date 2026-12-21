import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { organisations } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { jobs } from '../../jobs/client';

type AdminDeleteOrganisationOptions = {
  organisationId: string;
  /**
   * The name the admin typed to confirm; it must match the organisation's.
   */
  organisationName: string;
  sendEmailToOwner: boolean;
  requestedByUserId: number;
};

export const adminDeleteOrganisation = async ({
  organisationId,
  organisationName,
  sendEmailToOwner,
  requestedByUserId,
}: AdminDeleteOrganisationOptions) => {
  const organisation = await db.query.organisations.findFirst({
    where: eq(organisations.id, organisationId),
    columns: {
      id: true,
      name: true,
    },
  });

  if (!organisation) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Organisation not found',
    });
  }

  if (organisation.name !== organisationName) {
    throw new AppError(AppErrorCode.INVALID_REQUEST, {
      message: 'Organisation name does not match',
    });
  }

  // The deletion itself is offloaded to a background job because orphaning
  // potentially-large numbers of envelopes can take a while.
  await jobs.triggerJob({
    name: 'internal.admin-delete-organisation',
    payload: {
      organisationId: organisation.id,
      sendEmailToOwner,
      requestedByUserId,
    },
  });
};
