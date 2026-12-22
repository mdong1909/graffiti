import { db } from "@graffiti/db";
import { DocumentSigningOrder, EnvelopeType } from "@graffiti/db/enums";
import { recipients } from "@graffiti/db/schema";
import { and, eq, exists } from "drizzle-orm";

import { AppError, AppErrorCode } from "../../errors/app-error";
import { isTspEnvelope } from "../../types/signature-level";
import { isRecipientTurnBySigningOrder } from "../../utils/recipient-groups";

export type GetIsRecipientTurnOptions = {
  token: string;
};

export async function getIsRecipientsTurnToSign({ token }: GetIsRecipientTurnOptions) {
  const envelope = await db.query.envelopes.findFirst({
    where: (envelope) =>
      and(
        eq(envelope.type, EnvelopeType.DOCUMENT),
        exists(
          db
            .select({ id: recipients.id })
            .from(recipients)
            .where(and(eq(recipients.envelopeId, envelope.id), eq(recipients.token, token))),
        ),
      ),
    with: {
      documentMeta: true,
      recipients: true,
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope not found",
    });
  }

  if (envelope.documentMeta?.signingOrder !== DocumentSigningOrder.SEQUENTIAL) {
    return true;
  }

  const currentRecipient = envelope.recipients.find((recipient) => recipient.token === token);

  if (!currentRecipient) {
    return false;
  }

  return isRecipientTurnBySigningOrder(envelope.recipients, currentRecipient, {
    strictlySequential: isTspEnvelope(envelope),
  });
}
