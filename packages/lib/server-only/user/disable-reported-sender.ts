import { db } from '@graffiti/db';
import { envelopes } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { jobsClient } from '../../jobs/client';
import { logger } from '../../utils/logger';
import { shouldDisableReportedSender } from '../../utils/sender-trust';
import { disableUser } from './disable-user';

export type DisableReportedSenderOptions = {
  envelopeId: string;
};

export const disableReportedSender = async ({ envelopeId }: DisableReportedSenderOptions): Promise<boolean> => {
  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
    columns: {
      id: true,
    },
    with: {
      user: {
        columns: {
          id: true,
          disabled: true,
          roles: true,
        },
      },
      team: {
        columns: {},
        with: {
          organisation: {
            columns: {},
            with: {
              organisationClaim: {
                columns: {
                  originalSubscriptionClaimId: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!envelope) {
    return false;
  }

  const { user } = envelope;
  const { organisationClaim } = envelope.team.organisation;

  if (!shouldDisableReportedSender({ user, organisationClaim })) {
    return false;
  }

  await disableUser({ id: user.id });

  logger.warn({
    msg: 'Sender automatically disabled after a signing request was reported',
    userId: user.id,
    envelopeId: envelope.id,
  });

  await jobsClient.triggerJob({
    name: 'send.account.disabled.email',
    payload: {
      userId: user.id,
      reason: 'SIGNING_REQUEST_REPORTED',
      envelopeId: envelope.id,
    },
  });

  return true;
};
