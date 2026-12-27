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
import { eq, inArray, sql } from "drizzle-orm";

import { db } from "../../../../db/client";
import { envelopes, estateEmails, users } from "../../../../db/schema/index";

type SigningProgress = {
  signedCount: number;
  signerCount: number;
  /** The viewer can sign it now: they were asked, haven't answered, and nobody has to sign before them. */
  isYourTurn: boolean;
};

type Viewer = {
  id: number;
  /** They also sign what the estate's own email was asked to. */
  canSend: boolean;
};

type FindSigningProgressOptions = {
  envelopeIds: ReadonlyArray<string>;
  estateId: number;
  /** Null when whose turn it is doesn't matter: `isYourTurn` is then always false. */
  viewer: Viewer | null;
};

/** How far each request for signatures is, by its id. */
export const findSigningProgress = async ({
  envelopeIds,
  estateId,
  viewer,
}: FindSigningProgressOptions) => {
  if (envelopeIds.length === 0) {
    return new Map<string, SigningProgress>();
  }

  const [requests, address] = await Promise.all([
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
    viewer ? findSigningEmails(estateId, viewer) : undefined,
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
                viewer !== null &&
                address !== undefined &&
                (isAccountRecipient(signer, viewer.id, address.own) ||
                  (signer.userId === null && signer.email === address.estates)) &&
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

const findSigningEmails = async (estateId: number, { id, canSend }: Viewer) => {
  const [found] = await db
    .select({
      own: users.email,
      estates: estateEmails.email,
    })
    .from(users)
    .leftJoin(estateEmails, canSend ? eq(estateEmails.estateId, estateId) : sql`false`)
    .where(eq(users.id, id));

  return found;
};
