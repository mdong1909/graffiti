import { db } from '@graffiti/db';
import { FieldType } from '@graffiti/db/enums';
import { recipients } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { getAssistableRecipientsCondition } from '../../utils/recipient-conditions';

export interface GetRecipientsForAssistantOptions {
  token: string;
}

export const getRecipientsForAssistant = async ({ token }: GetRecipientsForAssistantOptions) => {
  const assistant = await db.query.recipients.findFirst({
    where: eq(recipients.token, token),
  });

  if (!assistant) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Assistant not found',
    });
  }

  const assistableRecipients = await db.query.recipients.findMany({
    // The assistant themself plus strictly later steps — never their own
    // group peers, with null orders treated as the tail step.
    where: getAssistableRecipientsCondition(assistant),
    with: {
      fields: {
        where: (field, { and, eq, ne, or }) =>
          or(
            eq(field.recipientId, assistant.id),
            and(ne(field.type, FieldType.SIGNATURE), eq(field.envelopeId, assistant.envelopeId)),
          ),
      },
    },
  });

  // Omit the token for recipients other than the assistant so
  // it doesn't get sent to the client.
  return assistableRecipients.map((recipient) => ({
    ...recipient,
    token: recipient.id === assistant.id ? token : '',
  }));
};
