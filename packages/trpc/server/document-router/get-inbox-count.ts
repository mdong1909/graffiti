import { DocumentStatus, EnvelopeType, RecipientRole } from '@graffiti/db/enums';
import { prisma } from '@graffiti/prisma';

import { authenticatedProcedure } from '../trpc';
import { ZGetInboxCountRequestSchema, ZGetInboxCountResponseSchema } from './get-inbox-count.types';

export const getInboxCountRoute = authenticatedProcedure
  .input(ZGetInboxCountRequestSchema)
  .output(ZGetInboxCountResponseSchema)
  .query(async ({ input, ctx }) => {
    const { readStatus } = input ?? {};

    const userEmail = ctx.user.email;

    const count = await prisma.recipient.count({
      where: {
        email: userEmail,
        readStatus,
        role: {
          not: RecipientRole.CC,
        },
        envelope: {
          type: EnvelopeType.DOCUMENT,
          status: {
            notIn: [DocumentStatus.DRAFT, DocumentStatus.REJECTED, DocumentStatus.CANCELLED],
          },
          deletedAt: null,
        },
      },
    });

    return {
      count,
    };
  });
