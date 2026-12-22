import { db } from "@graffiti/db";
import { EnvelopeType } from "@graffiti/db/enums";
import { envelopes, recipients } from "@graffiti/db/schema";
import { and, eq, inArray } from "drizzle-orm";

import { AppError, AppErrorCode } from "../../errors/app-error";

/**
 * The items of envelope `envelopeId`, read by a recipient of it through their signing token. Documents only: a
 * template's items cannot be read by token.
 */
export const getEnvelopeItemsByToken = async ({
  envelopeId,
  token,
}: {
  envelopeId: string;
  token: string;
}) => {
  const envelope = await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.id, envelopeId),
      eq(envelopes.type, EnvelopeType.DOCUMENT),
      inArray(
        envelopes.id,
        db
          .select({
            envelopeId: recipients.envelopeId,
          })
          .from(recipients)
          .where(eq(recipients.token, token)),
      ),
    ),
    with: {
      envelopeItems: {
        columns: {
          id: true,
          envelopeId: true,
          title: true,
          order: true,
        },
      },
    },
  });

  if (!envelope) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Envelope could not be found",
    });
  }

  return envelope.envelopeItems;
};
