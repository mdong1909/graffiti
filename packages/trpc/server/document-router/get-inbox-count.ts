import { db } from '@graffiti/db';
import { DocumentStatus, EnvelopeType, RecipientRole } from '@graffiti/db/enums';
import { envelopes, recipients } from '@graffiti/db/schema';
import { and, count, eq, isNull, ne, notInArray } from 'drizzle-orm';

import { authenticatedProcedure } from '../trpc';
import { ZGetInboxCountRequestSchema, ZGetInboxCountResponseSchema } from './get-inbox-count.types';

export const getInboxCountRoute = authenticatedProcedure
  .input(ZGetInboxCountRequestSchema)
  .output(ZGetInboxCountResponseSchema)
  .query(async ({ input, ctx }) => {
    const { readStatus } = input ?? {};

    const userEmail = ctx.user.email;

    const [result] = await db
      .select({ total: count() })
      .from(recipients)
      .innerJoin(envelopes, eq(envelopes.id, recipients.envelopeId))
      .where(
        and(
          eq(recipients.email, userEmail),
          readStatus ? eq(recipients.readStatus, readStatus) : undefined,
          ne(recipients.role, RecipientRole.CC),
          eq(envelopes.type, EnvelopeType.DOCUMENT),
          notInArray(envelopes.status, [DocumentStatus.DRAFT, DocumentStatus.REJECTED, DocumentStatus.CANCELLED]),
          isNull(envelopes.deletedAt),
        ),
      );

    return {
      count: result?.total ?? 0,
    };
  });
