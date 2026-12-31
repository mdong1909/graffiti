import {
  DocumentSigningOrder,
  DocumentStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import { isTspEnvelope } from "@graffiti/shared/types/signature-level.ts";
import { isRecipientTurnBySigningOrder } from "@graffiti/shared/utils/recipient-groups.ts";
import {
  isAccountRecipient,
  isCcRecipient,
  isRecipientExpired,
} from "@graffiti/shared/utils/recipients.ts";
import { eq, inArray } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, users } from "../../../../db/schema/index";

type SigningProgress = {
  signedCount: number;
  signerCount: number;
  /** The viewer can sign it now: they were asked, haven't answered, and nobody has to sign before them. */
  isYourTurn: boolean;
};

type FindSigningProgressOptions = {
  envelopeIds: ReadonlyArray<string>;
  /** Null when whose turn it is doesn't matter: `isYourTurn` is then always false. */
  viewerId: number | null;
};

/** How far each request for signatures is, by its id. */
export const findSigningProgress = async ({
  envelopeIds,
  viewerId,
}: FindSigningProgressOptions) => {
  if (envelopeIds.length === 0) {
    return new Map<string, SigningProgress>();
  }

  const [requests, viewer] = await Promise.all([
    db.query.envelopes.findMany({
      where: inArray(envelopes.id, [...envelopeIds]),
      columns: {
        id: true,
        status: true,
        signatureLevel: true,
      },
      with: {
        documentMeta: {
          columns: {
            signingOrder: true,
          },
        },
        recipients: {
          columns: {
            id: true,
            userId: true,
            email: true,
            role: true,
            signingOrder: true,
            signingStatus: true,
            expiresAt: true,
          },
        },
      },
    }),
    viewerId === null
      ? undefined
      : db.query.users.findFirst({
          where: eq(users.id, viewerId),
          columns: {
            id: true,
            email: true,
          },
        }),
  ]);

  return new Map(
    requests.map((request): [string, SigningProgress] => {
      const signers = request.recipients.filter((recipient) => !isCcRecipient(recipient));
      const isInOrder = request.documentMeta?.signingOrder === DocumentSigningOrder.SEQUENTIAL;

      return [
        request.id,
        {
          signedCount: signers.filter(({ signingStatus }) => signingStatus === SigningStatus.SIGNED)
            .length,
          signerCount: signers.length,
          isYourTurn:
            request.status === DocumentStatus.PENDING &&
            signers.some(
              (signer) =>
                viewer !== undefined &&
                isAccountRecipient(signer, viewer.id, viewer.email) &&
                signer.signingStatus === SigningStatus.NOT_SIGNED &&
                !isRecipientExpired(signer) &&
                (!isInOrder ||
                  isRecipientTurnBySigningOrder(signers, signer, {
                    strictlySequential: isTspEnvelope(request),
                  })),
            ),
        },
      ];
    }),
  );
};
