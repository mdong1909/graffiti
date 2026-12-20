import { db } from '@graffiti/db';
import { EnvelopeType, SigningStatus } from '@graffiti/db/enums';
import { envelopes, recipients } from '@graffiti/db/schema';
import { and, eq, exists } from 'drizzle-orm';

export type GetCompletedFieldsForTokenOptions = {
  token: string;
};

// Note: You many need to filter this on a per envelope item ID basis.
export const getCompletedFieldsForToken = async ({ token }: GetCompletedFieldsForTokenOptions) => {
  return await db.query.fields.findMany({
    where: (field) =>
      and(
        eq(field.inserted, true),
        exists(
          db
            .select({ id: envelopes.id })
            .from(envelopes)
            .where(
              and(
                eq(envelopes.id, field.envelopeId),
                eq(envelopes.type, EnvelopeType.DOCUMENT),
                exists(
                  db
                    .select({ id: recipients.id })
                    .from(recipients)
                    .where(and(eq(recipients.envelopeId, envelopes.id), eq(recipients.token, token))),
                ),
              ),
            ),
        ),
        exists(
          db
            .select({ id: recipients.id })
            .from(recipients)
            .where(and(eq(recipients.id, field.recipientId), eq(recipients.signingStatus, SigningStatus.SIGNED))),
        ),
      ),
    with: {
      signature: true,
      recipient: {
        columns: {
          name: true,
          email: true,
          signingStatus: true,
        },
      },
    },
  });
};
