import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { TEnvelopeItemsByTokenResponse } from "@graffiti/shared/types/signing/recipient-signing.ts";
import { and, eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients } from "../../../../db/schema/index";

/**
 * The items of envelope `envelopeId`, read by a recipient of it through their signing token.
 */
export const getEnvelopeItemsByToken = async ({
  envelopeId,
  token,
}: {
  envelopeId: string;
  token: string;
}): Promise<TEnvelopeItemsByTokenResponse["data"]> => {
  const envelope = await db.query.envelopes.findFirst({
    where: and(
      eq(envelopes.id, envelopeId),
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
