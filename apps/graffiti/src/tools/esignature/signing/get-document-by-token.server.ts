import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { isDocumentCompleted } from "@graffiti/shared/utils/document.ts";
import { eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, recipients } from "../../../../db/schema/index";
import { assertSenderNotDisabled } from "../../../server/user/assert-user-not-disabled";
import { toSigningStatus } from "./get-signing-status-by-token.server";

export interface GetDocumentByTokenOptions {
  token: string;
}

/**
 * The document a signing link opens, as the pages around signing show it. Whether the viewer may use the link is the
 * caller's to check first (`findRecipientAccess`).
 */
export const getDocumentByToken = async ({ token }: GetDocumentByTokenOptions) => {
  if (!token) {
    throw new Error("Missing token");
  }

  const envelope = await db.query.envelopes.findFirst({
    where: inArray(
      envelopes.id,
      db
        .select({
          envelopeId: recipients.envelopeId,
        })
        .from(recipients)
        .where(eq(recipients.token, token)),
    ),
    columns: {
      id: true,
      estateId: true,
      title: true,
      status: true,
      deletedAt: true,
    },
    with: {
      recipients: {
        columns: {
          token: true,
          role: true,
          signingStatus: true,
        },
      },
      envelopeItems: {
        columns: {
          id: true,
          title: true,
          envelopeId: true,
        },
      },
    },
  });

  const recipient = envelope?.recipients.find((candidate) => candidate.token === token);
  const envelopeItem = envelope?.envelopeItems.at(0);

  if (!envelope || !recipient || !envelopeItem) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Document not found",
    });
  }

  // A finished document outlives its sender's membership, so its recipients can still open it.
  if (!isDocumentCompleted(envelope.status)) {
    await assertSenderNotDisabled({ envelopeId: envelope.id });
  }

  // Not the recipients themselves: each one's token would let its holder sign as them.
  return {
    id: envelope.id,
    estateId: envelope.estateId,
    title: envelope.title,
    status: envelope.status,
    envelopeItem,
    signingStatus: toSigningStatus(envelope),
    recipientSigningStatus: recipient.signingStatus,
  };
};
