import {
  EnvelopeType,
  FieldType,
  RecipientRole,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { and, eq, exists, ne, or } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, fields as fieldsTable, recipients } from "../../../../db/schema/index";
import { getLaterSigningStepRecipientsCondition } from "../documents/recipient-conditions.server";

export type GetFieldsForTokenOptions = {
  token: string;
};

// Note: You many need to filter this on a per envelope item ID basis.
export const getFieldsForToken = async ({ token }: GetFieldsForTokenOptions) => {
  if (!token) {
    throw new Error("Missing token");
  }

  const recipient = await db.query.recipients.findFirst({
    where: eq(recipients.token, token),
  });

  if (!recipient) {
    return [];
  }

  if (recipient.role === RecipientRole.ASSISTANT) {
    return await db.query.fields.findMany({
      where: (field) =>
        or(
          and(
            ne(field.type, FieldType.SIGNATURE),
            exists(
              db
                .select({ id: recipients.id })
                .from(recipients)
                .where(
                  and(
                    eq(recipients.id, field.recipientId),
                    ne(recipients.signingStatus, SigningStatus.SIGNED),
                    eq(recipients.envelopeId, recipient.envelopeId),
                    getLaterSigningStepRecipientsCondition(recipient),
                  ),
                ),
            ),
            exists(
              db
                .select({ id: envelopes.id })
                .from(envelopes)
                .where(
                  and(
                    eq(envelopes.id, field.envelopeId),
                    eq(envelopes.id, recipient.envelopeId),
                    eq(envelopes.type, EnvelopeType.DOCUMENT),
                  ),
                ),
            ),
          ),
          eq(field.recipientId, recipient.id),
        ),
      with: {
        signature: true,
      },
    });
  }

  return await db.query.fields.findMany({
    where: eq(fieldsTable.recipientId, recipient.id),
    with: {
      signature: true,
    },
  });
};
