import { DeleteEmailIdentityCommand } from '@aws-sdk/client-sesv2';

import { AppError, AppErrorCode } from '@documenso/lib/errors/app-error';
import { prisma } from '@documenso/prisma';

import { logger } from '@documenso/lib/utils/logger';
import { getSesClient } from './create-email-domain';

type DeleteEmailDomainOptions = {
  emailDomainId: string;
};

/**
 * Delete the email domain and SES email identity.
 *
 * Permission is assumed to be checked in the caller.
 */
export const deleteEmailDomain = async ({ emailDomainId }: DeleteEmailDomainOptions) => {
  const emailDomain = await prisma.emailDomain.findUnique({
    where: {
      id: emailDomainId,
    },
  });

  if (!emailDomain) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Email domain not found',
    });
  }

  const sesClient = getSesClient();

  await sesClient
    .send(
      new DeleteEmailIdentityCommand({
        EmailIdentity: emailDomain.domain,
      }),
    )
    .catch((error: unknown) => {
      logger.error(error);

      // Do nothing if it no longer exists in SES.
      if (error instanceof Error && error.name === 'NotFoundException') {
        return;
      }
    });

  await prisma.emailDomain.delete({
    where: {
      id: emailDomainId,
    },
  });
};
