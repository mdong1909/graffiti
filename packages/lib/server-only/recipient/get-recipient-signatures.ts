import { db } from '@graffiti/db';
import { fields, signatures } from '@graffiti/db/schema';
import { and, eq, exists } from 'drizzle-orm';

export type GetRecipientSignaturesOptions = {
  recipientId: number;
};

export const getRecipientSignatures = async ({ recipientId }: GetRecipientSignaturesOptions) => {
  return await db
    .select()
    .from(signatures)
    .where(
      exists(
        db
          .select({ id: fields.id })
          .from(fields)
          .where(and(eq(fields.id, signatures.fieldId), eq(fields.recipientId, recipientId))),
      ),
    );
};
